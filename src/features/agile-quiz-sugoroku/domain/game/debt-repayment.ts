/**
 * 負債の返済（純粋関数）
 *
 * スプリントの開始時に返済を選ぶと負債が減り、代わりにそのスプリントの制限時間が短くなる。
 */

/** 返済した後に残る負債の割合 */
const REMAINING_DEBT_RATIO = 0.5;

/** 返済を選んだスプリントの、制限時間の割合 */
const REPAYMENT_TIME_RATIO = 0.8;

/** 返済を選べるか（最初のスプリントと、負債の無いときは選べない） */
export function canRepayDebt(sprintNumber: number, debt: number): boolean {
  return sprintNumber > 0 && debt > 0;
}

/** 返済した後の負債（端数は切り捨て） */
export function repayDebt(debt: number): number {
  return Math.floor(debt * REMAINING_DEBT_RATIO);
}

/** 返済を選んだスプリントの制限時間（秒） */
export function getRepaymentTimeLimit(timeLimit: number): number {
  return Math.round(timeLimit * REPAYMENT_TIME_RATIO);
}
