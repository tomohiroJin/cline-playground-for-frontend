/**
 * 写し手が印を置く盤面の操作と、完成判定
 */
import { computeClues } from './clues';
import type { Clues, LineClue } from './clues';
import type { Grid } from './grid';

/** 数字の本数と同じ大きさの、何も塗っていない盤面を作る */
export const createEmptyBoard = (clues: Clues): Grid => clues.rows.map(() => clues.cols.map(() => false));

/** 指定したマスの塗りを反転した新しい盤面を返す。盤面の外を指定したときは同じ内容を返す */
export const toggleCell = (board: Grid, row: number, col: number): Grid =>
  board.map((cells, r) => cells.map((filled, c) => (r === row && c === col ? !filled : filled)));

const matchesLine = (actual: LineClue | undefined, expected: LineClue): boolean =>
  actual !== undefined && actual.length === expected.length && expected.every((run, i) => actual[i] === run);

const matchesLines = (actual: ReadonlyArray<LineClue>, expected: ReadonlyArray<LineClue>): boolean =>
  actual.length === expected.length && expected.every((clue, i) => matchesLine(actual[i], clue));

/**
 * 完成判定。置いた印から求めた数字が、問題の数字とすべて一致するかを見る。
 * 答えの絵とは照合しない（design.md「完成の判定は数字との一致で行う」）。
 */
export const isSolved = (board: Grid, clues: Clues): boolean => {
  const actual = computeClues(board);
  return matchesLines(actual.rows, clues.rows) && matchesLines(actual.cols, clues.cols);
};
