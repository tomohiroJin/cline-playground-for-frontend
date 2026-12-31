/**
 * 負債の返済のテスト
 */
import { canRepayDebt, getScoringCorrectRate, repayDebt } from './debt-repayment';

describe('負債の返済', () => {
  it.each([[1, 0], [5, 2], [20, 10], [45, 22]])('負債 %i は返済すると %i になる', (before, after) => {
    expect(repayDebt(before)).toBe(after);
  });

  it('最初のスプリントと、負債の無いときは選べない', () => {
    expect(canRepayDebt(0, 10)).toBe(false);
    expect(canRepayDebt(1, 0)).toBe(false);
    expect(canRepayDebt(1, 1)).toBe(true);
  });

  it('返済したスプリントの正解は、評価では7割に数える', () => {
    const stats = { totalCorrect: 10, totalQuestions: 20 };
    expect(getScoringCorrectRate({ ...stats, repayingCorrect: 0 })).toBe(50);
    // 10問のうち5問が7割になり、8.5問ぶん
    expect(getScoringCorrectRate({ ...stats, repayingCorrect: 5 })).toBe(43);
  });

  it('返済の記録が無い古い中断データでは、正答率をそのまま使う', () => {
    expect(getScoringCorrectRate({ totalCorrect: 10, totalQuestions: 20 })).toBe(50);
    expect(getScoringCorrectRate({ totalCorrect: 0, totalQuestions: 0 })).toBe(0);
  });
});
