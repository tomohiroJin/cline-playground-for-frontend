/**
 * 完成した行・列への自動×。この一手で塗りが数字と一致した行・列の、何も置いていないマスに×を置く。
 * 答えの絵とは照合しない（数字と一致しただけなので、置きまちがいのまま×が付くこともある）。
 */
import { isSolved } from './board';
import type { Board, Mark } from './board';
import type { Clues, LineClue } from './clues';
import { getColumn, isLineComplete } from './line-progress';

const isUntouched = (line: ReadonlyArray<Mark>): boolean => line.every((mark) => mark === 'blank');

/**
 * この一手で×を置く行・列か。前は完成していなくて、いま完成したもの。
 * 数字が 0 の行・列は、はじめから完成しているので、まだ何も置いていなければ、この一手で置く。
 */
const isNewlyCompleted = (clue: LineClue, before: ReadonlyArray<Mark>, after: ReadonlyArray<Mark>): boolean =>
  isLineComplete(clue, after) && (!isLineComplete(clue, before) || (clue.length === 0 && isUntouched(before)));

/** この一手で×を置く行・列の番号 */
const findNewlyCompleted = (
  clues: Clues,
  before: Board,
  after: Board,
): { readonly rows: ReadonlyArray<number>; readonly cols: ReadonlyArray<number> } => ({
  rows: clues.rows.flatMap((clue, row) =>
    isNewlyCompleted(clue, before[row] ?? [], after[row] ?? []) ? [row] : [],
  ),
  cols: clues.cols.flatMap((clue, col) =>
    isNewlyCompleted(clue, getColumn(before, col), getColumn(after, col)) ? [col] : [],
  ),
});

/**
 * before から after への一手で完成した行・列に×を置いた盤面を返す。
 * 前から完成していた行・列には触れない（まだ何も置いていない、数字が 0 の行・列を除く）。全体が完成したときは何も置かない。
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
