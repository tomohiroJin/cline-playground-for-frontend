/**
 * 負債の返済（純粋関数）
 *
 * スプリントの開始時に返済を選ぶと負債が減り、代わりにそのスプリントの正解の評価が下がる。
 */
import { percentage } from '../../../../shared/utils/math-utils';
import type { GameStats } from '../types';

/** 返済した後に残る負債の割合 */
const REMAINING_DEBT_RATIO = 0.5;

/** 返済を選んだスプリントの正解が、評価の上で数えられる割合 */
export const REPAYING_ANSWER_VALUE = 0.7;

/** 返済を選べるか（最初のスプリントと、負債の無いときは選べない） */
export function canRepayDebt(sprintNumber: number, debt: number): boolean {
  return sprintNumber > 0 && debt > 0;
}

/** 返済した後の負債（端数は切り捨て） */
export function repayDebt(debt: number): number {
  return Math.floor(debt * REMAINING_DEBT_RATIO);
}

/**
 * 評価に使う正答率（0〜100）
 *
 * 返済に手を取られた分だけ、返済を選んだスプリントの正解を割り引く。画面に出す正答率は割り引かない。
 */
export function getScoringCorrectRate(
  { totalCorrect, totalQuestions, repayingCorrect = 0 }: Pick<GameStats, 'totalCorrect' | 'totalQuestions' | 'repayingCorrect'>,
): number {
  return percentage(totalCorrect - repayingCorrect * (1 - REPAYING_ANSWER_VALUE), totalQuestions);
}
