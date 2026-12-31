import { addCrestDate, CREST_LIMIT, isCrestDate, listCrests, recoverCrestDates } from './talisman-crests';
import { createTalismanPuzzle, generateTalisman } from './talisman';

const DAY = '2026-12-25';
const NEXT_DAY = '2026-12-26';
const solvedBoard = (date: string) =>
  createTalismanPuzzle(date).solution.map((cells) => cells.map((filled) => (filled ? '#' : 'x')).join(''));

describe('写した護符の紋の日付', () => {
  it('新しい日を先頭に足し、同じ日は1度だけにする', () => {
    expect(addCrestDate(addCrestDate([DAY], NEXT_DAY), DAY)).toEqual([NEXT_DAY, DAY]);
  });

  it('時計を戻して写しても、日付の新しい順に並ぶ', () => {
    expect(addCrestDate([NEXT_DAY], DAY)).toEqual([NEXT_DAY, DAY]);
  });

  it('上限を超えたら、古い日から外す。日付だけなので、保存は大きくならない', () => {
    const dates = Array.from({ length: 28 }, (_, day) => day + 1).flatMap((day) =>
      ['01', '02'].map((month) => `2027-${month}-${String(day).padStart(2, '0')}`),
    );
    const kept = dates.reduce(addCrestDate, [] as ReadonlyArray<string>);

    expect([kept.length, kept[0], kept.at(-1), JSON.stringify(kept).length < 500]).toEqual([CREST_LIMIT, '2027-02-28', '2027-01-27', true]);
  });

  it.each([['2027-01-01', true], ['2027-02-30', false], ['2027-1-1', false], ['x', false], [3, false]])(
    '日付として読めるか: %s',
    (value, expected) => {
      expect(isCrestDate(value)).toBe(expected);
    },
  );
});

describe('listCrests（日付から紋を作り直す）', () => {
  it('その日の紋と同じ形になる', () => {
    expect(listCrests([NEXT_DAY, DAY])).toEqual([
      { date: NEXT_DAY, grid: generateTalisman(NEXT_DAY).grid },
      { date: DAY, grid: generateTalisman(DAY).grid },
    ]);
  });
});

describe('recoverCrestDates（紋を残していなかったころの保存から拾う）', () => {
  it('写し終えた盤が残っていれば、その日を足す', () => {
    expect(recoverCrestDates([], { [`talisman-${DAY}`]: { board: solvedBoard(DAY), missCount: 0 } })).toEqual([DAY]);
  });

  it('途中の盤・壊れた盤・知らない id は足さない', () => {
    const saved = {
      [`talisman-${DAY}`]: { board: solvedBoard(DAY).map((row, index) => (index === 4 ? '.'.repeat(10) : row)), missCount: 0 },
      [`talisman-${NEXT_DAY}`]: { board: ['#'], missCount: 0 },
      'talisman-x': { board: solvedBoard(DAY), missCount: 0 },
    };

    expect(recoverCrestDates([], saved)).toEqual([]);
  });
});
