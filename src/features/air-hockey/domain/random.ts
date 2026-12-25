import type { RandomFn } from './types';

/** min 以上 max 未満の乱数を返す */
export const randomBetween = (random: RandomFn, min: number, max: number): number => random() * (max - min) + min;
