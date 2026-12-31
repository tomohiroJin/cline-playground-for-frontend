/**
 * 進行の保存の形と、進行（session）との行き来。
 * 保存するのは、問題ごとの盤面と見立ての経過。解いたかどうかと朱印は、そこから決まる。
 * 元に戻す履歴は保存しない。
 */
import type { Board, Mark } from './board';
import type { Puzzle } from './puzzles';
import { countUntilMitate } from './seal';
import { createSession } from './session';
import type { Session } from './session';

/** 1問ぶんの保存 */
export type SavedPuzzle = {
  /** 盤面。1行1文字列で、# は塗り、x は×、. は何も無い */
  readonly board: ReadonlyArray<string>;
  readonly missCount: number;
  /** 正解した時点の塗り進み具合。まだ正解していなければ項目ごと無い */
  readonly hitProgress?: number;
  /** 見立てが開いたか。開いていなければ項目ごと無い（この項目が無かったころの保存も読める） */
  readonly mitateOpened?: boolean;
};

/** 問題の id → 保存 */
export type SavedPuzzles = Readonly<Record<string, SavedPuzzle>>;

const SYMBOL_OF_MARK: Readonly<Record<Mark, string>> = { filled: '#', crossed: 'x', blank: '.' };
const MARK_OF_SYMBOL: Readonly<Record<string, Mark>> = { '#': 'filled', x: 'crossed', '.': 'blank' };

export const snapshotSession = (session: Session): SavedPuzzles =>
  Object.fromEntries(
    session.puzzles.map((puzzle, index) => {
      const entry = session.entries[index];
      const board = (entry?.board ?? []).map((cells) => cells.map((mark) => SYMBOL_OF_MARK[mark]).join(''));
      const hitProgress = entry?.mitate.hitProgress;
      const saved: SavedPuzzle = {
        board,
        missCount: entry?.mitate.missCount ?? 0,
        ...(hitProgress === undefined ? {} : { hitProgress }),
        ...(entry?.mitateOpened === true ? { mitateOpened: true } : {}),
      };
      return [puzzle.id, saved];
    }),
  );

/** 保存の盤面を戻す。大きさや記号が問題と合わなければ undefined */
const parseBoard = (puzzle: Puzzle, rows: ReadonlyArray<string>): Board | undefined => {
  const board = rows.map((row) => [...row].map((symbol) => MARK_OF_SYMBOL[symbol]));
  const fitsPuzzle =
    board.length === puzzle.clues.rows.length && board.every((cells) => cells.length === puzzle.clues.cols.length);
  return fitsPuzzle && board.every((cells): cells is Mark[] => cells.every((mark) => mark !== undefined))
    ? board
    : undefined;
};

const isValidMitate = ({ missCount, hitProgress }: SavedPuzzle): boolean =>
  Number.isInteger(missCount) &&
  missCount >= 0 &&
  (hitProgress === undefined || (hitProgress >= 0 && hitProgress <= 1));

/**
 * 見立てが開いていたか。項目の無い前の保存では、一度でも見立てていれば開いていたものとし、
 * そうでなければ、保存した盤面の塗りの数で決める。
 */
const wasMitateOpened = (puzzle: Puzzle, board: Board, { mitateOpened, missCount, hitProgress }: SavedPuzzle): boolean =>
  mitateOpened === true || missCount > 0 || hitProgress !== undefined || countUntilMitate(board, puzzle.solution) === 0;

/**
 * 保存から進行を作る。保存の無い問題、壊れた保存の問題は、最初の状態にする。
 * 選んでいる問題は、解く順番の先頭に戻す。
 */
export const restoreSession = (
  puzzles: ReadonlyArray<Puzzle>,
  saved: SavedPuzzles,
  orderIds?: ReadonlyArray<string>,
): Session => {
  const initial = createSession(puzzles, orderIds);
  return {
    ...initial,
    entries: initial.entries.map((entry, index) => {
      const puzzle = puzzles[index];
      const savedPuzzle = puzzle === undefined ? undefined : saved[puzzle.id];
      const board = puzzle === undefined || savedPuzzle === undefined ? undefined : parseBoard(puzzle, savedPuzzle.board);
      return puzzle === undefined || savedPuzzle === undefined || board === undefined || !isValidMitate(savedPuzzle)
        ? entry
        : {
            ...entry,
            board,
            mitate: { missCount: savedPuzzle.missCount, hitProgress: savedPuzzle.hitProgress },
            mitateOpened: wasMitateOpened(puzzle, board, savedPuzzle),
          };
    }),
  };
};
