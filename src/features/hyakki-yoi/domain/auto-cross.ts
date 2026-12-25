/**
 * 完成した行・列への自動×。この一手で塗りが数字と一致した行・列の、何も置いていないマスに×を置く。
 * 答えの絵とは照合しない（数字と一致しただけなので、置きまちがいのまま×が付くこともある）。
 */
import { isSolved } from './board';
import type { Board } from './board';
import type { Clues } from './clues';
import { getColumn, isLineComplete } from './line-progress';

/** この一手で完成した（前は完成していなかった）行・列の番号 */
const findNewlyCompleted = (
  clues: Clues,
  before: Board,
  after: Board,
): { readonly rows: ReadonlyArray<number>; readonly cols: ReadonlyArray<number> } => ({
  rows: clues.rows.flatMap((clue, row) =>
    isLineComplete(clue, after[row] ?? []) && !isLineComplete(clue, before[row] ?? []) ? [row] : [],
  ),
  cols: clues.cols.flatMap((clue, col) =>
    isLineComplete(clue, getColumn(after, col)) && !isLineComplete(clue, getColumn(before, col)) ? [col] : [],
  ),
});

/**
 * before から after への一手で完成した行・列に×を置いた盤面を返す。
 * 前から完成していた行・列には触れない。全体が完成したときは何も置かない。
 */
export const crossCompletedLines = (before: Board, after: Board, clues: Clues): Board => {
  if (isSolved(after, clues)) return after;
  const completed = findNewlyCompleted(clues, before, after);
  return after.map((cells, row) =>
    cells.map((mark, col) =>
      mark === 'blank' && (completed.rows.includes(row) || completed.cols.includes(col)) ? 'crossed' : mark,
    ),
  );
};
