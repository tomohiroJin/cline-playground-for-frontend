import type { RandomFn } from './types';

const UINT32_RANGE = 4294967296;

/** 種から乱数の関数を作る（mulberry32）。同じ種なら、いつも同じ順番で同じ値を返す */
export const createSeededRandom = (seed: number): RandomFn => {
  if (!Number.isInteger(seed)) throw new Error(`乱数の種が整数ではありません: ${seed}`);
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };
};

/** 新しい種（0 以上 2^32 未満の整数）を作る */
export const createSeed = (random: RandomFn): number => Math.floor(random() * UINT32_RANGE);
