/**
 * 「本日の一枚」と鑑定チャレンジの記録のテスト
 */
import { recordDailyClear } from './record-daily-clear';
import { recordChallengeMedal } from './record-challenge-medal';
import { getDailyStatus } from './get-daily-status';
import { calculateScore } from '../../domain/scoring/score-calculator';
import { getDivisionStandard } from '../../domain/scoring/division-standard';
import { themes } from '../../domain/theme/themes';
import { MockDailyRecordStorage, MockMedalStorage } from '../../test-helpers/mock-storage';

const { moves, seconds } = getDivisionStandard(4);
const scoreAt = (actualMoves: number, elapsedSeconds: number) =>
  calculateScore({ actualMoves, elapsedSeconds, hintUsed: false, division: 4 });

describe('本日の一枚の記録', () => {
  it('解くと、その日の成績と連続日数が残る', () => {
    const storage = new MockDailyRecordStorage();
    const clear = { imageId: 'img', score: scoreAt(moves, seconds) };

    expect(getDailyStatus(themes, '20261226', storage)).toMatchObject({ streak: 0 });
    expect(getDailyStatus(themes, '20261226', storage).record).toBeUndefined();

    expect(recordDailyClear({ ...clear, date: '20261225' }, storage)).toEqual({ streak: 1 });
    expect(recordDailyClear({ ...clear, date: '20261226' }, storage)).toEqual({ streak: 2 });
    recordDailyClear({ ...clear, date: '20261226' }, storage);

    const status = getDailyStatus(themes, '20261226', storage);
    expect(status.record).toMatchObject({ bestRank: '★★★', clearCount: 2 });
    expect(status.streak).toBe(2);
  });

  it('次の日になると、未挑戦に戻る', () => {
    const storage = new MockDailyRecordStorage();
    recordDailyClear({ date: '20261226', imageId: 'img', score: scoreAt(moves, seconds) }, storage);
    const status = getDailyStatus(themes, '20261227', storage);
    expect(status.record).toBeUndefined();
    expect(status.streak).toBe(1);
  });
});

describe('鑑定チャレンジの記録', () => {
  it('メダルを記録し、上のメダルだけで上書きする', () => {
    const storage = new MockMedalStorage();

    expect(recordChallengeMedal('img', scoreAt(moves + 1, seconds), storage)).toBe('silver');
    expect(recordChallengeMedal('img', scoreAt(moves, seconds), storage)).toBe('gold');
    expect(recordChallengeMedal('img', scoreAt(moves + 1, seconds + 1), storage)).toBe('bronze');

    expect(storage.getAll()).toEqual([{ imageId: 'img', division: 4, medal: 'gold' }]);
  });
});
