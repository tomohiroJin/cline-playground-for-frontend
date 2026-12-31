import { adoptNight } from './evaluate';
import { countMemorized, findWidestGap, hourScoreOf, replayHourScores } from './hour-scores';
import type { HourScore } from './hour-scores';
import { HOUR_IDS } from './rules';
import type { HourId } from './rules';
import { solveNight } from './solver';

const hoursOf = (scores: ReadonlyArray<number>): ReadonlyArray<HourScore> =>
  scores.map((score, index) => ({ hour: HOUR_IDS[index] as HourId, score, memorized: 0 }));

describe('hour-scores（刻ごとの成績）', () => {
  it('夜の通しの得点と見覚えから、前の刻までのぶんを引く', () => {
    const past: ReadonlyArray<HourScore> = [{ hour: 'boar', score: 410, memorized: 3 }];

    expect(hourScoreOf('rat', past, { score: 560, memorized: ['kasa', 'me', 'kitsune', 'wa'] })).toEqual({
      hour: 'rat',
      score: 150,
      memorized: 1,
    });
  });

  describe('最善の手順の打ち直し', () => {
    // 今夜の盤面の例・大行列の夜・番号の小さい盤面
    it.each([
      [20261225, 'usual'],
      [20261231, 'usual'],
      [20270101, 'grand'],
      [1, 'usual'],
    ] as const)('番号 %i（%s）で、刻ごとの得点の合計が、夜明けの点を含めて今夜の最善点と一致する', (seed, scale) => {
      const boards = (adoptNight(seed, scale) ?? []).map(({ board }) => board);
      const best = solveNight(boards);

      const hours = replayHourScores(boards, best?.routes ?? []);

      expect(hours.map(({ hour }) => hour)).toEqual(['boar', 'rat', 'ox', 'tiger']);
      expect(hours.reduce((total, { score }) => total + score, 0)).toBe(best?.score);
      expect(countMemorized(hours)).toBeLessThanOrEqual(12);
    });
  });

  describe('差がいちばん大きい刻', () => {
    it('最善との差が最大の刻を返す', () => {
      expect(findWidestGap(hoursOf([300, 100, 200, 900]), hoursOf([400, 400, 450, 1100]))).toBe('rat');
    });

    it('始めていない刻は比べない', () => {
      expect(findWidestGap(hoursOf([300, 100]), hoursOf([400, 400, 450, 1100]))).toBe('rat');
    });

    it('同じ差なら、早い刻を返す', () => {
      expect(findWidestGap(hoursOf([300, 300]), hoursOf([400, 400]))).toBe('boar');
    });

    it('合計が最善点に届いていれば、無い（同じ点の別の手順で、刻ごとの点の配分だけが違うとき）', () => {
      expect(findWidestGap(hoursOf([410, 430, 460, 1010]), hoursOf([410, 420, 470, 1010]))).toBeUndefined();
    });

    it('どの刻も最善に届いていれば、無い（前の刻で最善の手順を上回っていても同じ）', () => {
      expect(findWidestGap(hoursOf([400, 420]), hoursOf([400, 400]))).toBeUndefined();
    });
  });
});
