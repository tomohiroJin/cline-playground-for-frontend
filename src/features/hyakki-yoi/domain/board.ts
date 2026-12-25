/**
 * 写し手が印を置く盤面の操作と、完成判定
 */
import { computeClues } from './clues';
import type { Clues, LineClue } from './clues';

/** マスに置いた印。crossed は「ここは塗らない」の×印 */
export type Mark = 'blank' | 'filled' | 'crossed';

/** 写し手が置ける印（消すときは同じ印をもう一度置く） */
export type PlacedMark = Exclude<Mark, 'blank'>;

export type Board = ReadonlyArray<ReadonlyArray<Mark>>;

/** 数字の本数と同じ大きさの、何も置いていない盤面を作る */
export const createEmptyBoard = (clues: Clues): Board => clues.rows.map(() => clues.cols.map(() => 'blank'));

/**
 * 指定したマスに印を置いた新しい盤面を返す。
 * 同じ印がすでにあれば消し、別の印なら置き替える。盤面の外を指定したときは同じ内容を返す。
 */
export const placeMark = (board: Board, row: number, col: number, mark: PlacedMark): Board =>
  board.map((cells, r) =>
    cells.map((current, c) => (r !== row || c !== col ? current : current === mark ? 'blank' : mark)),
  );

const matchesLine = (actual: LineClue | undefined, expected: LineClue): boolean =>
  actual !== undefined && actual.length === expected.length && expected.every((run, i) => actual[i] === run);

const matchesLines = (actual: ReadonlyArray<LineClue>, expected: ReadonlyArray<LineClue>): boolean =>
  actual.length === expected.length && expected.every((clue, i) => matchesLine(actual[i], clue));

/**
 * 完成判定。置いた塗りから求めた数字が、問題の数字とすべて一致するかを見る。
 * 答えの絵とは照合しない（design.md「完成の判定は数字との一致で行う」）。×は塗りに数えない。
 */
export const isSolved = (board: Board, clues: Clues): boolean => {
  const actual = computeClues(board.map((cells) => cells.map((mark) => mark === 'filled')));
  return matchesLines(actual.rows, clues.rows) && matchesLines(actual.cols, clues.cols);
};
