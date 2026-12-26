import { calculateDailyStreak, DailyRecord, mergeDailyClear } from './daily-record';
import { PuzzleScore } from '../types';

const score = (over: Partial<PuzzleScore> = {}): PuzzleScore => ({
  totalScore: 8000,
  moveCount: 120,
  elapsedTime: 180,
  hintUsed: false,
  division: 4,
  rank: '★★★',
  standardMoves: 100,
  standardSeconds: 150,
  ...over,
});
const on = (date: string): DailyRecord =>
  mergeDailyClear(undefined, { date, imageId: 'img', score: score() });

describe('mergeDailyClear', () => {
  it('初めてのクリアはそのまま記録になる', () => {
    expect(on('20261226')).toEqual({
      date: '20261226',
      imageId: 'img',
      division: 4,
      bestScore: 8000,
      bestRank: '★★★',
      bestTime: 180,
      bestMoves: 120,
      clearCount: 1,
    });
  });

  it('2回目以降は項目ごとに最良値を残し、回数を足す', () => {
    const merged = mergeDailyClear(on('20261226'), {
      date: '20261226',
      imageId: 'img',
      score: score({ totalScore: 6000, rank: '★★☆', elapsedTime: 100, moveCount: 300 }),
    });
    expect(merged).toMatchObject({
      bestScore: 8000,
      bestRank: '★★★',
      bestTime: 100,
      bestMoves: 120,
      clearCount: 2,
    });
  });
});

describe('calculateDailyStreak', () => {
  it('記録がなければ 0', () => {
    expect(calculateDailyStreak([], '20261226')).toBe(0);
  });

  it('今日まで続いた日数を数える（並び順は問わない）', () => {
    const records = ['20261225', '20261226', '20261224'].map(on);
    expect(calculateDailyStreak(records, '20261226')).toBe(3);
  });

  it('今日がまだでも、昨日までの連続は途切れない', () => {
    expect(calculateDailyStreak(['20261224', '20261225'].map(on), '20261226')).toBe(2);
  });

  it('1日空くと途切れる', () => {
    expect(calculateDailyStreak(['20261223', '20261224'].map(on), '20261226')).toBe(0);
    expect(calculateDailyStreak(['20261224', '20261226'].map(on), '20261226')).toBe(1);
  });

  it('月・年・うるう日をまたいでも続く', () => {
    expect(calculateDailyStreak(['20261231', '20270101'].map(on), '20270101')).toBe(2);
    expect(calculateDailyStreak(['20280228', '20280229', '20280301'].map(on), '20280301')).toBe(3);
  });
});
