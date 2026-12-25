import { computeClues } from './clues';
import { FIRST_PUZZLE, FIRST_PUZZLE_SOLUTION } from './first-puzzle';

describe('FIRST_PUZZLE（最初の縦切り用の固定問題）', () => {
  it('5×5 の盤面である', () => {
    expect([FIRST_PUZZLE.clues.rows.length, FIRST_PUZZLE.clues.cols.length]).toEqual([5, 5]);
  });

  it('行と列の数字が決まっている', () => {
    expect(FIRST_PUZZLE.clues).toEqual({
      rows: [[1], [3], [5], [1], [2]],
      cols: [[1], [2, 1], [5], [2], [1]],
    });
  });

  it('数字は答えの絵から算出したものと一致する', () => {
    expect(computeClues(FIRST_PUZZLE_SOLUTION)).toEqual(FIRST_PUZZLE.clues);
  });
});
