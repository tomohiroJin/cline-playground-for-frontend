import { computeMedianHitProgress } from './play-log';
import type { MitateRecord } from './play-log';

const record = (correct: boolean, progress: number): MitateRecord => ({
  puzzleId: 'oni',
  guessedId: correct ? 'oni' : 'nue',
  correct,
  progress,
});

describe('computeMedianHitProgress（見立てに正解した時点の塗り進み具合の中央値）', () => {
  it('正解の記録が無ければ undefined を返す', () => {
    expect(computeMedianHitProgress([record(false, 0.3)])).toBeUndefined();
  });

  it('正解が奇数個なら、真ん中の値を返す', () => {
    expect(computeMedianHitProgress([record(true, 0.9), record(true, 0.2), record(true, 0.6)])).toBe(0.6);
  });

  it('正解が偶数個なら、真ん中の2つの平均を返す', () => {
    expect(computeMedianHitProgress([record(true, 0.2), record(true, 0.4)])).toBeCloseTo(0.3);
  });

  it('外した記録は中央値に入れない', () => {
    expect(computeMedianHitProgress([record(false, 0.1), record(true, 0.7), record(false, 0.9)])).toBe(0.7);
  });
});
