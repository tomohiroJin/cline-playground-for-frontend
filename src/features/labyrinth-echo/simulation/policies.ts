/**
 * 迷宮の残響 - シミュレーション選択ポリシー
 *
 * 1イベントに対する選択方針を集約する。RunPolicy の実装群。
 */
import { processChoice } from '../domain/events/event-utils';
import type { RunPolicy } from './run-simulator';
import type { PathDef, PathId } from '../domain/constants/path-defs';
import type { Player, StatusEffectId } from '../domain/models/player';
import { determineEnding } from '../domain/services/ending-service';
import type { GameEvent } from '../domain/events/event-utils';
import { STATUS_META } from '../domain/constants/status-effect-defs';
import { CFG } from '../domain/constants/config';

/** 指定した順で最初に見つかった道を選ぶ */
const preferPath = (paths: readonly PathDef[], ...order: PathId[]): PathDef =>
  order.map(id => paths.find(p => p.id === id)).find(p => p !== undefined) ?? paths[0];

/** 体力か精神のどちらかが、最大値に対してこの割合を下回っているか */
const isWorn = (player: Player, ratio: number): boolean =>
  player.hp < player.maxHp * ratio || player.mn < player.maxMn * ratio;

/** 慎重ポリシー: 解決後 hp+mn 最良の選択肢を貪欲選択（脱出を最優先） */
export const carefulPolicy: RunPolicy = {
  choosePath: (paths, player) => (isWorn(player, 0.7) ? preferPath(paths, 'rest', 'exploration') : preferPath(paths, 'exploration')),
  choose(event, player, fx, diff) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < event.ch.length; i++) {
      const res = processChoice({ event, choiceIdx: i, player, fx, diff });
      const score = res.outcome.fl === 'escape'
        ? Number.POSITIVE_INFINITY
        : res.drained.hp + res.drained.mn;
      if (score > bestScore) { bestScore = score; bestIdx = i; }
    }
    return bestIdx;
  },
};

/** 無策ポリシー: 一様ランダム選択 */
export const randomPolicy: RunPolicy = {
  choose(event, _player, _fx, _diff, rng) {
    return Math.floor(rng.random() * event.ch.length);
  },
};

/** balanced が「もう十分」とみなす情報値（扉の「知恵」が開く値） */
const BALANCED_INF_GOAL = 39;

/**
 * 均等ポリシー: 体力・精神・情報を最大値（情報は目標値）に対する割合で等しく育てる。
 * 脱出できる選択肢が複数あるときは一様に選ぶ。扉の3ルートの偏りを測るために使う。
 */
export const balancedPolicy: RunPolicy = {
  choosePath: (paths, player) => (isWorn(player, 0.7) ? preferPath(paths, 'rest', 'exploration') : preferPath(paths, 'exploration')),
  choose(event, player, fx, diff, rng) {
    const results = event.ch.map((_, choiceIdx) => processChoice({ event, choiceIdx, player, fx, diff }));
    const exits = results.flatMap((r, i) => (r.outcome.fl === 'escape' ? [i] : []));
    if (exits.length > 0) return exits[Math.floor(rng.random() * exits.length)];
    const scores = results.map(({ drained: p }) =>
      p.hp <= 0 || p.mn <= 0
        ? -1
        : p.hp / p.maxHp + p.mn / p.maxMn + Math.min(p.inf, BALANCED_INF_GOAL) / BALANCED_INF_GOAL);
    return scores.indexOf(Math.max(...scores));
  },
};

/** ロアハンター: 読み解き選択肢(fl:"frag:")があれば必ず読む。なければ careful。 */
export const lorePolicy: RunPolicy = {
  choosePath: paths => preferPath(paths, 'exploration'),
  choose(event, player, fx, diff, rng) {
    const fragIdx = event.ch.findIndex(c => c.o?.some(o => typeof o.fl === 'string' && o.fl.startsWith('frag:')));
    if (fragIdx >= 0) return fragIdx;
    return carefulPolicy.choose(event, player, fx, diff, rng);
  },
};

/**
 * 無謀ポリシー: 脱出できるなら脱出（悪状態のまま run を終える）。
 * それ以外は生存できる中で「最も stats を消耗する／状態異常(add:)を負う」選択を取る。
 * 低stats脱出（madness/battered）や状態異常保持(iron/cursed)エンディングの到達性検証用。
 */
export const recklessPolicy: RunPolicy = {
  choosePath: paths => preferPath(paths, 'trap', 'encounter'),
  choose(event, player, fx, diff) {
    let escapeIdx = -1;
    let worstIdx = 0;
    let worstScore = Infinity;
    let anySurvive = false;
    for (let i = 0; i < event.ch.length; i++) {
      const res = processChoice({ event, choiceIdx: i, player, fx, diff });
      if (res.outcome.fl === 'escape') { escapeIdx = i; continue; }
      if (res.drained.hp <= 0 || res.drained.mn <= 0) continue; // 即死手は避ける（脱出前に死なない）
      anySurvive = true;
      // hp+mn が低いほど悪。状態異常付与(add:)はさらに優先（statuses 依存ENDの炙り出し）
      const seeksStatus = typeof res.outcome.fl === 'string' && res.outcome.fl.startsWith('add:');
      const score = res.drained.hp + res.drained.mn - (seeksStatus ? 1000 : 0);
      if (score < worstScore) { worstScore = score; worstIdx = i; }
    }
    if (escapeIdx >= 0) return escapeIdx;
    return anySurvive ? worstIdx : 0;
  },
};

/** 窓の狭いエンディング（状態異常や瀕死のまま脱出する） */
export type NarrowEndingId = 'iron' | 'battered' | 'madness' | 'cursed';

/** 知識の導き（scholar）に吸われないよう、情報値をこの値までに抑える */
const NARROW_INF_LIMIT = CFG.ENDING_SCHOLAR_INF_MIN - 12;

/** 結末ごとに、抱えたまま脱出したい状態異常 */
const WANTED_STATUSES: Readonly<Record<NarrowEndingId, readonly StatusEffectId[]>> = {
  iron: ['負傷', '混乱', '呪い'],
  battered: [],
  madness: [],
  cursed: ['呪い', '出血', '恐怖'],
};

/** 深い階層だけの場面か（毎手削られる状態異常は、出口が近くなってから抱える） */
const isDeep = (event: GameEvent): boolean => Math.min(...event.fl) >= CFG.MAX_FLOOR - 1;

/**
 * 狙いのエンディングだけを目指す方針。
 * 体力と精神を保ちつつ情報を集めすぎず、欲しい状態異常は残し、それ以外は避ける。
 * 脱出できる場面では、狙った結末になる選択肢だけを選ぶ（ならなければ次の機会を待つ）。
 */
export const seekEndingPolicy = (target: NarrowEndingId): RunPolicy => ({
  choosePath: (paths, player, _rng, floor) => {
    if (target === 'cursed' && floor >= 3) return preferPath(paths, 'trap', 'encounter'); // 呪いは第3層より深い罠に多い
    return isWorn(player, 0.7) ? preferPath(paths, 'rest', 'encounter') : preferPath(paths, 'encounter');
  },
  choose(event, player, fx, diff) {
    const scores = event.ch.map((_, choiceIdx) => {
      const { drained: p, outcome } = processChoice({ event, choiceIdx, player, fx, diff });
      if (outcome.fl === 'escape') return determineEnding(p, [], diff).id === target ? Infinity : -10;
      if (p.hp <= 0 || p.mn <= 0) return -20;
      const wanted = p.statuses.filter(s =>
        WANTED_STATUSES[target].includes(s) && (isDeep(event) || STATUS_META[s].tick === null)).length;
      const unwanted = p.statuses.length - wanted;
      const chasesCurse = target === 'cursed' && outcome.fl?.startsWith('chain:') ? 1 : 0; // 連鎖の先で呪われることがある
      const excessInfo = target === 'cursed' ? 0 : Math.max(0, p.inf - NARROW_INF_LIMIT) / 3;
      return p.hp / p.maxHp + p.mn / p.maxMn + Math.min(wanted, 2) + chasesCurse - unwanted * 0.5 - excessInfo;
    });
    return scores.indexOf(Math.max(...scores));
  },
});
