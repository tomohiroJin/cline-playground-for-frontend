/**
 * 「矛盾を見る」。置いた印が数字と両立しない行・列を探す。
 * 答えの絵とは照合しない（design.md「ミスは即時判定しない」）。
 */
import type { Board, Mark } from './board';
import type { Clues, LineClue } from './clues';
import { solveLine } from './solver';
import type { CellState } from './solver';

/** 矛盾のある行・列の番号（0始まり） */
export type Contradictions = {
  readonly rows: ReadonlyArray<number>;
  readonly cols: ReadonlyArray<number>;
};

export const NO_CONTRADICTIONS: Contradictions = { rows: [], cols: [] };

const STATE_OF_MARK: Readonly<Record<Mark, CellState>> = {
  blank: 'unknown',
  filled: 'filled',
  crossed: 'empty',
};

const listContradictedLines = (
  clues: ReadonlyArray<LineClue>,
  pickLine: (index: number) => ReadonlyArray<Mark>,
): ReadonlyArray<number> =>
  clues
    .map((clue, index) => ({ index, line: solveLine(clue, pickLine(index).map((mark) => STATE_OF_MARK[mark])) }))
    .filter(({ line }) => line === undefined)
    .map(({ index }) => index);

export const findContradictions = (board: Board, clues: Clues): Contradictions => ({
  rows: listContradictedLines(clues.rows, (row) => board[row] ?? []),
  cols: listContradictedLines(clues.cols, (col) => board.map((cells) => cells[col] ?? 'blank')),
});
