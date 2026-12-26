/**
 * 迷宮の残響 - キャリア（周回）シミュレータ
 *
 * 真ルート解禁まで run を繰り返し、echoDepth 蓄積・断片収集・レガシー解禁の
 * 累積過程を再現する。本番ドメイン関数（applyVictory/canPurchase/
 * isTrueRouteUnlocked/unlockedLegacies）を流用し定数乖離を防ぐ。決定論（seed固定）。
 */
import { simulateRun } from './run-simulator';
import type { RunPolicy } from './run-simulator';
import { applyVictory } from '../domain/services/reward-service';
import { canPurchase, computeFx, earnedUnlocks } from '../domain/services/unlock-service';
import { ENDINGS } from '../domain/constants/ending-defs';
import { UNLOCKS } from '../domain/constants/unlock-defs';
import { FX_BOOL } from '../domain/models/unlock';
import type { FxBoolKey, UnlockDef } from '../domain/models/unlock';
import { isTrueRouteUnlocked } from '../domain/services/finale-service';
import { unlockedLegacies } from '../domain/services/legacy-service';
import { createMetaState } from '../domain/models/meta-state';
import type { MetaState } from '../domain/models/meta-state';
import type { DifficultyDef } from '../domain/models/difficulty';
import type { FxState } from '../domain/models/unlock';
import type { EchoLegacy } from '../domain/models/echo';
import type { GameEvent } from '../domain/events/event-utils';
import { SeededRandomSource } from '../domain/events/random';

/** 1周（run）の記録 */
export interface CareerStep {
  runIndex: number;
  survived: boolean;
  cause: string;
  floorReached: number;
  depth: number;
  fragmentCount: number;
  fragsReadThisRun: number;
  safetyNetGranted: boolean;
}

/** 1キャリア（真ルート解禁まで）の結果 */
export interface CareerResult {
  /** 数値加算ではない特別の知見を最初に手にした周（buysUnlocks のときだけ。無ければ null） */
  readonly styleUnlockRun: number | null;
  unlocked: boolean;
  runsToUnlock: number;
  escapesToUnlock: number;
  deathsToUnlock: number;
  finalDepth: number;
  finalFragments: number;
  timeline: CareerStep[];
  legacyUnlocks: { runIndex: number; legacyId: string }[];
}

/** 数値の加算ではなく、できることを増やす特別の知見か */
const isStyleUnlock = (u: UnlockDef): boolean =>
  u.category === 'special' && Object.keys(u.effects).some(k => FX_BOOL.has(k as FxBoolKey));

/** 購入できる知見を買い、自動解放も反映する。遊び方を変えるものを優先し、次に安い順に買う */
const buyUnlocks = (meta: MetaState): MetaState => {
  let next: MetaState = { ...meta, unlocked: [...meta.unlocked, ...earnedUnlocks(meta)] };
  for (;;) {
    const def = UNLOCKS.filter(u => canPurchase(u, next))
      .sort((a, b) => Number(isStyleUnlock(b)) - Number(isStyleUnlock(a)) || a.cost - b.cost)[0];
    if (!def) return next;
    next = { ...next, kp: next.kp - def.cost, unlocked: [...next.unlocked, def.id] };
  }
};

/** 1キャリアを決定論的にシミュレートする */
export const simulateCareer = (params: {
  difficulty: DifficultyDef;
  fx: FxState;
  policy: RunPolicy;
  events: readonly GameEvent[];
  careerSeed: number;
  maxRuns: number;
  pressure?: number;
  legacy?: EchoLegacy | null;
  /** true なら、得た知見ポイントで知見を買いながら周回する（fx は無視する） */
  buysUnlocks?: boolean;
}): CareerResult => {
  const { difficulty, fx, policy, events, careerSeed, maxRuns, pressure = 0, legacy = null, buysUnlocks = false } = params;
  let meta: MetaState = createMetaState();
  let runs = 0, escapes = 0, deaths = 0;
  const timeline: CareerStep[] = [];
  const legacyUnlocks: { runIndex: number; legacyId: string }[] = [];
  const seenLegacies = new Set<string>();
  let styleUnlockRun: number | null = null;

  while (runs < maxRuns) {
    runs++;
    // 周回ごとに決定論シード（キャリアシード×1000 + run番号）
    const rng = new SeededRandomSource(careerSeed * 1000 + runs);
    const res = simulateRun({ difficulty, fx: buysUnlocks ? computeFx(meta.unlocked) : fx, rng, policy, events, pressure, meta, legacy });

    let fragsReadThisRun = 0;
    let safetyNetGranted = false;

    if (res.survived) {
      escapes++;
      // Set ベースで断片を管理し、run 内重複を自動除去する
      // （同一断片が複数階に登録されている場合、metaCond が run 内で更新されないため
      //   同一 run で2回読まれうる。Set により重複を排除して正確に1カウントとする）
      const fragmentSet = new Set<string>(meta.fragments);
      const prevSize = fragmentSet.size;
      for (const id of res.fragmentsRead) {
        fragmentSet.add(id);
      }
      fragsReadThisRun = fragmentSet.size - prevSize;
      const victory = applyVictory({ ...meta, fragments: [...fragmentSet] }, {
        ending: ENDINGS.find(e => e.id === res.endingId)!, difficulty, pressure, revenants: 0,
      });
      safetyNetGranted = victory.fragments.length > fragmentSet.size;
      meta = { ...meta, ...victory };

      // レガシー解禁検知（新規に完収集された先人）
      for (const lg of unlockedLegacies(meta.fragments)) {
        if (!seenLegacies.has(lg.id)) {
          seenLegacies.add(lg.id);
          legacyUnlocks.push({ runIndex: runs, legacyId: lg.id });
        }
      }
    } else {
      deaths++;
      meta = { ...meta, totalDeaths: meta.totalDeaths + 1, kp: meta.kp + difficulty.rewards.kpOnDeath };
    }
    meta = { ...meta, runs, totalEvents: meta.totalEvents + res.events };
    if (buysUnlocks) {
      meta = buyUnlocks(meta);
      if (styleUnlockRun === null && UNLOCKS.some(u => isStyleUnlock(u) && meta.unlocked.includes(u.id))) styleUnlockRun = runs;
    }

    timeline.push({
      runIndex: runs,
      survived: res.survived,
      cause: res.cause,
      floorReached: res.floorReached,
      depth: meta.echoDepth,
      fragmentCount: meta.fragments.length,
      fragsReadThisRun,
      safetyNetGranted,
    });

    if (isTrueRouteUnlocked(meta)) {
      return { unlocked: true, runsToUnlock: runs, escapesToUnlock: escapes, deathsToUnlock: deaths, finalDepth: meta.echoDepth, finalFragments: meta.fragments.length, timeline, legacyUnlocks, styleUnlockRun };
    }
  }
  return { unlocked: false, runsToUnlock: runs, escapesToUnlock: escapes, deathsToUnlock: deaths, finalDepth: meta.echoDepth, finalFragments: meta.fragments.length, timeline, legacyUnlocks, styleUnlockRun };
};
