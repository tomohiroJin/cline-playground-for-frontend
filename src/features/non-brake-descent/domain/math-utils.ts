import type { RandomFn } from './types';

/** 有限数であることを検証する */
const ensureFinite = (value: number, label: string): void => {
  if (!Number.isFinite(value)) {
    throw new Error(`Expected finite ${label}`);
  }
};

/** min <= max であることを検証する */
const ensureRange = (min: number, max: number): void => {
  if (min > max) {
    throw new Error('Expected min to be <= max');
  }
};

/** 数学ユーティリティ関数群 */
export const mathUtils = {
  /** 値を指定範囲内にクランプする */
  clamp: (v: number, min: number, max: number): number => {
    ensureFinite(v, 'value');
    ensureFinite(min, 'min');
    ensureFinite(max, 'max');
    ensureRange(min, max);
    return Math.max(min, Math.min(max, v));
  },
  /** 線形補間を行う */
  lerp: (a: number, b: number, t: number): number => {
    ensureFinite(a, 'a');
    ensureFinite(b, 'b');
    ensureFinite(t, 't');
    return a + (b - a) * t;
  },
  /** 指定範囲内のランダムな数値を返す */
  randomRange: (random: RandomFn, min: number, max: number): number => {
    ensureFinite(min, 'min');
    ensureFinite(max, 'max');
    ensureRange(min, max);
    return min + random() * (max - min);
  },
  /** 指定確率でランダムな真偽値を返す */
  randomBool: (random: RandomFn, p = 0.5): boolean => {
    ensureFinite(p, 'probability');
    return random() < p;
  },
  /** 出やすさに応じて候補を1つ選ぶ（乱数は1回だけ使う） */
  pickWeighted: <T>(random: RandomFn, candidates: readonly { readonly value: T; readonly weight: number }[]): T => {
    if (candidates.length === 0) {
      throw new Error('Expected at least one candidate');
    }
    let rest = random() * candidates.reduce((sum, { weight }) => sum + weight, 0);
    const picked = candidates.find(({ weight }) => {
      rest -= weight;
      return rest < 0;
    });
    return (picked ?? candidates[candidates.length - 1]).value;
  },
  /** 値を指定範囲で正規化する（0〜1に変換） */
  normalize: (v: number, min: number, max: number): number => {
    ensureFinite(v, 'value');
    ensureFinite(min, 'min');
    ensureFinite(max, 'max');
    ensureRange(min, max);
    if (min === max) {
      return 0;
    }
    return (v - min) / (max - min);
  },
} as const;
