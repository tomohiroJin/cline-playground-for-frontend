import { createEmptyBoard, isSolved, toggleCell } from './board';
import type { Clues } from './clues';

const CLUES: Clues = { rows: [[2], [1]], cols: [[2], [1]] };

describe('createEmptyBoard', () => {
  it('数字の本数と同じ大きさの、何も塗っていない盤面を作る', () => {
    expect(createEmptyBoard(CLUES)).toEqual([
      [false, false],
      [false, false],
    ]);
  });
});

describe('toggleCell', () => {
  it('塗っていないマスを塗る', () => {
    const board = toggleCell(createEmptyBoard(CLUES), 1, 0);

    expect(board).toEqual([
      [false, false],
      [true, false],
    ]);
  });

  it('塗ったマスをもう一度選ぶと元に戻す', () => {
    const board = toggleCell(toggleCell(createEmptyBoard(CLUES), 1, 0), 1, 0);

    expect(board).toEqual(createEmptyBoard(CLUES));
  });

  it('元の盤面を書き換えない', () => {
    const original = createEmptyBoard(CLUES);

    toggleCell(original, 0, 0);

    expect(original).toEqual(createEmptyBoard(CLUES));
  });

  it('盤面の外のマスを選んでも盤面は変わらない', () => {
    const original = createEmptyBoard(CLUES);

    expect(toggleCell(original, 2, 0)).toEqual(original);
  });
});

describe('isSolved（完成判定）', () => {
  it('何も塗っていない盤面は完成ではない', () => {
    expect(isSolved(createEmptyBoard(CLUES), CLUES)).toBe(false);
  });

  it('すべての行と列が数字と一致すると完成になる', () => {
    const board = [
      [true, true],
      [true, false],
    ];

    expect(isSolved(board, CLUES)).toBe(true);
  });

  it('行は一致しても列が一致しなければ完成ではない', () => {
    const board = [
      [true, true],
      [false, true],
    ];

    expect(isSolved(board, CLUES)).toBe(false);
  });

  it('余分に塗ったマスがあれば完成ではない', () => {
    const board = [
      [true, true],
      [true, true],
    ];

    expect(isSolved(board, CLUES)).toBe(false);
  });
});
