/**
 * 迷宮の残響 - シミュレーション選択ポリシー
 *
 * 1イベントに対する選択方針を集約する。RunPolicy の実装群。
 */
import { processChoice } from '../domain/events/event-utils';
import type { RunPolicy } from './run-simulator';

/** 慎重ポリシー: 解決後 hp+mn 最良の選択肢を貪欲選択（脱出を最優先） */
export const carefulPolicy: RunPolicy = {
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
