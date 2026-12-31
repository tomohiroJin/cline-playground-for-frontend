/** 一夜で見覚えた数の自己最高の言い方 */
import type { BestMemorized } from '../application/record';
import { YOKAI_IDS } from '../domain/yokai';

export const FULL_NIGHT_GOAL = '次は、一夜で十二扇。';
export const FULL_NIGHT_DONE = '一夜で十二扇を、そろえた。';
export const REACH_NOTE = '（／の右は、その夜に届く数）';

/** 例: 「一夜の自己最高 9／11」。届く数を数え終わっていない夜では「一夜の自己最高 9」 */
export const describeBestNight = ({ memorized, reach }: BestMemorized): string =>
  `一夜の自己最高 ${memorized}${reach === undefined ? '' : `／${reach}`}`;

/** 屏風がそろったあとの、次の目標 */
export const goalOf = (bestNight: BestMemorized | undefined): string =>
  bestNight?.memorized === YOKAI_IDS.length ? FULL_NIGHT_DONE : FULL_NIGHT_GOAL;
