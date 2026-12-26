/**
 * 迷宮の残響 - RewardService（生還の報酬）
 *
 * 生還で得る知見・残響断片と、周回記録の更新を計算する純粋関数群。
 * ゲーム本体と周回シミュレータが同じ計算を使う。
 */
import type { DifficultyDef, DifficultyId } from '../models/difficulty';
import type { EndingDef } from '../models/ending';
import type { MetaState } from '../models/meta-state';
import { incrementEchoDepth, selectSafetyNetFragment } from './echo-service';

/** 生還1回で得る断片の数（難易度別） */
export const FRAGMENTS_ON_WIN: Readonly<Record<DifficultyId, number>> = Object.freeze({
  easy: 1, normal: 2, hard: 3, abyss: 4,
});

/** 断片が1つ増えるのに必要な残響圧 */
export const PRESSURE_PER_FRAGMENT = 2;

/** 初めての結末で加わる断片の数 */
export const FRAGMENTS_FOR_NEW_ENDING = 2;

/** 難易度が無いとき（テストなど）の基礎知見 */
const DEFAULT_WIN_KP = 4;

/** 生還の内容 */
export interface VictoryInput {
  readonly ending: Pick<EndingDef, 'id' | 'bonusKp'>;
  readonly difficulty: DifficultyDef | null;
  readonly pressure: number;
  /** このランで退けた亡霊の数 */
  readonly revenants: number;
}

/** 生還の報酬 */
export interface VictoryReward {
  readonly kp: number;
  /** 知見の内訳 */
  readonly kpParts: { readonly base: number; readonly ending: number; readonly pressure: number; readonly revenants: number };
  /** 新しく得た断片の ID */
  readonly fragments: readonly string[];
}

/** 難易度と残響圧で決まる、生還1回の断片の数（初めての結末の分は含まない） */
export const fragmentsOnWin = (difficultyId: DifficultyId | undefined, pressure: number): number =>
  (difficultyId ? FRAGMENTS_ON_WIN[difficultyId] : 1) + Math.floor(pressure / PRESSURE_PER_FRAGMENT);

/** 断片を count 個まで選ぶ。解禁済みの未収集が尽きたら、そこで止まる */
const pickFragments = (echoDepth: number, collected: readonly string[], count: number): string[] => {
  const picked: string[] = [];
  while (picked.length < count) {
    const next = selectSafetyNetFragment(echoDepth, [...collected, ...picked]);
    if (!next) break;
    picked.push(next.id);
  }
  return picked;
};

/** 生還の報酬を計算する */
export const victoryReward = (meta: MetaState, { ending, difficulty, pressure, revenants }: VictoryInput): VictoryReward => {
  const base = difficulty?.rewards.kpOnWin ?? DEFAULT_WIN_KP;
  const kpParts = { base, ending: ending.bonusKp, pressure: Math.round(base * pressure * 0.25), revenants };
  const count = fragmentsOnWin(difficulty?.id, pressure) + (meta.endings.includes(ending.id) ? 0 : FRAGMENTS_FOR_NEW_ENDING);
  return {
    kp: kpParts.base + kpParts.ending + kpParts.pressure + kpParts.revenants,
    kpParts,
    fragments: pickFragments(incrementEchoDepth(meta.echoDepth), meta.fragments, count),
  };
};

const addOnce = <T>(list: readonly T[], item: T): readonly T[] => (list.includes(item) ? list : [...list, item]);

/** 生還を周回記録に反映した差分を返す */
export const applyVictory = (meta: MetaState, input: VictoryInput) => {
  const reward = victoryReward(meta, input);
  return {
    escapes: meta.escapes + 1,
    kp: meta.kp + reward.kp,
    endings: addOnce(meta.endings, input.ending.id),
    clearedDifficulties: input.difficulty ? addOnce(meta.clearedDifficulties, input.difficulty.id) : meta.clearedDifficulties,
    echoDepth: incrementEchoDepth(meta.echoDepth),
    fragments: [...meta.fragments, ...reward.fragments],
    maxPressureCleared: Math.max(meta.maxPressureCleared, input.pressure),
  };
};
