/**
 * 負債の返済のテスト
 */
import { DIFFICULTY_CONFIGS } from '../scoring';
import { canRepayDebt, getRepaymentTimeLimit, repayDebt } from './debt-repayment';

describe('負債の返済', () => {
  it.each([[1, 0], [5, 2], [20, 10], [45, 22]])('負債 %i は返済すると %i になる', (before, after) => {
    expect(repayDebt(before)).toBe(after);
  });

  it('最初のスプリントと、負債の無いときは選べない', () => {
    expect(canRepayDebt(0, 10)).toBe(false);
    expect(canRepayDebt(1, 0)).toBe(false);
    expect(canRepayDebt(1, 1)).toBe(true);
  });

  it('制限時間は、どの難易度でも短くなる', () => {
    expect(DIFFICULTY_CONFIGS.map(d => getRepaymentTimeLimit(d.timeLimit))).toEqual([16, 12, 8, 6]);
  });
});
