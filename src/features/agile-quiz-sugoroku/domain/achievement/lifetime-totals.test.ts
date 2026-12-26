/**
 * 通算の成績のテスト
 */
import { createHistoryEntry } from '../testing/test-factories';
import { addToLifetimeTotals, sumHistory } from './lifetime-totals';

describe('通算の成績', () => {
  it('履歴が無ければ 0 から始まる', () => {
    expect(sumHistory([])).toEqual({ playCount: 0, totalCorrect: 0, teamTypeIds: [] });
  });

  it('履歴の回数・正解数・チームタイプを合計する', () => {
    const history = [
      createHistoryEntry({ totalCorrect: 10, teamTypeId: 'agile' }),
      createHistoryEntry({ totalCorrect: 7, teamTypeId: 'synergy' }),
      createHistoryEntry({ totalCorrect: 3, teamTypeId: 'agile' }),
    ];
    expect(sumHistory(history)).toEqual({ playCount: 3, totalCorrect: 20, teamTypeIds: ['agile', 'synergy'] });
  });

  it('1回分を足しても、元の値は変えない', () => {
    const totals = { playCount: 1, totalCorrect: 5, teamTypeIds: ['agile'] };
    expect(addToLifetimeTotals(totals, { totalCorrect: 4, teamTypeId: 'forming' }))
      .toEqual({ playCount: 2, totalCorrect: 9, teamTypeIds: ['agile', 'forming'] });
    expect(totals).toEqual({ playCount: 1, totalCorrect: 5, teamTypeIds: ['agile'] });
  });
});
