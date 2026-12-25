/**
 * 数字（行・列のヒント）の算出
 */
import type { Grid } from './grid';

/** 1本の行・列の数字。塗ったマスの連なりの長さを、端から順に並べたもの */
export type LineClue = ReadonlyArray<number>;

/** 盤面全体の数字。rows は上から、cols は左から */
export type Clues = {
  readonly rows: ReadonlyArray<LineClue>;
  readonly cols: ReadonlyArray<LineClue>;
};

/** 1本の行・列から数字を求める。塗ったマスが無ければ空の配列を返す */
export const computeLineClue = (line: ReadonlyArray<boolean>): LineClue =>
  line
    .map((filled) => (filled ? '#' : ' '))
    .join('')
    .split(' ')
    .map((run) => run.length)
    .filter((length) => length > 0);

const pickColumn = (grid: Grid, col: number): ReadonlyArray<boolean> => grid.map((row) => row[col] === true);

/** 盤面から、すべての行と列の数字を求める。列の数は1行目の長さで決める */
export const computeClues = (grid: Grid): Clues => ({
  rows: grid.map(computeLineClue),
  cols: (grid[0] ?? []).map((_, col) => computeLineClue(pickColumn(grid, col))),
});
