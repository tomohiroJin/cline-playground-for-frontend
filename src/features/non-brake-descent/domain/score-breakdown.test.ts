import { addPoints, calcFinalScore, calcPlayScore, createScoreBreakdown } from './score-breakdown';
import type { ScoreBreakdown } from './score-breakdown';

describe('得点の内訳', () => {
  const points: ScoreBreakdown = { ramp: 1000, combo: 200, item: 500, enemy: 300, nearMiss: 150, speed: 70, time: 40 };

  it('遊んでいる間の得点には、速度とタイムのボーナスを含めないこと', () => {
    expect(calcPlayScore(points)).toBe(2150);
  });

  it('最終スコアは、すべての項目の合計と一致すること', () => {
    expect(calcFinalScore(points)).toBe(Object.values(points).reduce((sum, value) => sum + value, 0));
  });

  it('指定した項目にだけ足し、元の内訳は変えないこと', () => {
    const before = createScoreBreakdown();
    expect(addPoints(addPoints(before, 'item', 500), 'item', 500)).toEqual({ ...before, item: 1000 });
    expect(calcFinalScore(before)).toBe(0);
  });
});
