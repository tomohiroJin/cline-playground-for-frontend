/**
 * 進行の保存の形と、進行（session）との行き来。
 * 保存するのは、問題ごとの盤面と見立ての経過、写し直しの途中。解いたかどうかと朱印は、そこから決まる。
 * 元に戻す履歴は保存しない。
 */
import { isSolved } from './board';
import type { Board, Mark } from './board';
import { listCompleteLines } from './line-progress';
import type { Puzzle } from './puzzles';
import { countUntilMitate } from './seal';
import { createSession, isPuzzleSolved } from './session';
import type { Session } from './session';

/** 1回ぶんの写しの保存 */
export type SavedAttempt = {
  /** 盤面。1行1文字列で、# は塗り、x は×、. は何も無い */
  readonly board: ReadonlyArray<string>;
  readonly missCount: number;
  /** 正解した時点の塗り進み具合。まだ正解していなければ項目ごと無い */
  readonly hitProgress?: number;
  /** 見立てが開いたか。開いていなければ項目ごと無い（この項目が無かったころの保存も読める） */
  readonly mitateOpened?: boolean;
  /** 見立てで外した妖怪の id。無ければ項目ごと無い */
  readonly missedIds?: ReadonlyArray<string>;
  /** 控えの続きの、読めた字の数。まだ読めていなければ項目ごと無い */
  readonly readCount?: number;
};

/** 1問ぶんの保存 */
export type SavedPuzzle = SavedAttempt & {
  /** どの絵の盤か（Puzzle の edition）。絵を描き直していない問題と、描き直す前の保存には無い */
  readonly edition?: number;
  /** 絵を描き直したので、写しかけの盤を白紙に戻した。戻していなければ項目ごと無い */
  readonly renewed?: boolean;
  /** 解く順番を変える前に開いていた枠。そうでなければ項目ごと無い */
  readonly keptOpen?: boolean;
  /** 写し直しの途中。無ければ項目ごと無い */
  readonly recopy?: SavedAttempt;
};

/** 問題の id → 保存 */
export type SavedPuzzles = Readonly<Record<string, SavedPuzzle>>;

type Entry = Session['entries'][number];
type Attempt = NonNullable<Entry['recopy']>;

const SYMBOL_OF_MARK: Readonly<Record<Mark, string>> = { filled: '#', crossed: 'x', blank: '.' };
const MARK_OF_SYMBOL: Readonly<Record<string, Mark>> = { '#': 'filled', x: 'crossed', '.': 'blank' };

const snapshotAttempt = ({ board, mitate, mitateOpened, missedIds, readCount }: Attempt): SavedAttempt => ({
  board: board.map((cells) => cells.map((mark) => SYMBOL_OF_MARK[mark]).join('')),
  missCount: mitate.missCount,
  ...(mitate.hitProgress === undefined ? {} : { hitProgress: mitate.hitProgress }),
  ...(mitateOpened ? { mitateOpened } : {}),
  ...(missedIds.length === 0 ? {} : { missedIds }),
  ...(readCount === 0 ? {} : { readCount }),
});

const snapshotEntry = (puzzle: Puzzle, entry: Entry): SavedPuzzle => ({
  ...snapshotAttempt(entry),
  ...(puzzle.edition === undefined ? {} : { edition: puzzle.edition }),
  ...(entry.renewed ? { renewed: true } : {}),
  ...(entry.keptOpen ? { keptOpen: true } : {}),
  ...(entry.recopy === undefined ? {} : { recopy: snapshotAttempt(entry.recopy) }),
});

export const snapshotSession = (session: Session): SavedPuzzles =>
  Object.fromEntries(
    session.puzzles.flatMap((puzzle, index) => {
      const entry = session.entries[index];
      return entry === undefined ? [] : [[puzzle.id, snapshotEntry(puzzle, entry)] as const];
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

const isValidMitate = ({ missCount, hitProgress }: SavedAttempt): boolean =>
  Number.isInteger(missCount) &&
  missCount >= 0 &&
  (hitProgress === undefined || (hitProgress >= 0 && hitProgress <= 1));

/**
 * 見立てが開いていたか。項目の無い前の保存では、一度でも見立てていれば開いていたものとし、
 * そうでなければ、保存した盤面の塗りの数で決める。
 */
const wasMitateOpened = (puzzle: Puzzle, board: Board, { mitateOpened, missCount, hitProgress }: SavedAttempt): boolean =>
  mitateOpened === true || missCount > 0 || hitProgress !== undefined || countUntilMitate(board, puzzle.solution) === 0;

/** 外した札。札に無い id と、正解の id は捨てる（正解の札が選べなくならないように） */
const restoreMissedIds = (puzzle: Puzzle, missedIds: ReadonlyArray<string> = []): ReadonlyArray<string> =>
  missedIds.filter((id) => id !== puzzle.id && puzzle.candidates?.includes(id) !== false);

/** 読めた字の数。続きの字の数に収める。おかしな値は、まだ読めていないものとする */
const restoreReadCount = ({ riddleOrder }: Puzzle, readCount = 0): number =>
  Number.isInteger(readCount) ? Math.min(Math.max(readCount, 0), [...riddleOrder].length) : 0;

/** 1回ぶんの写しを戻す。壊れていれば undefined */
const restoreAttempt = (puzzle: Puzzle, saved: SavedAttempt): Attempt | undefined => {
  const board = parseBoard(puzzle, saved.board);
  return board === undefined || !isValidMitate(saved)
    ? undefined
    : {
        board,
        past: [],
        future: [],
        mitate: { missCount: saved.missCount, hitProgress: saved.hitProgress },
        mitateOpened: wasMitateOpened(puzzle, board, saved),
        missedIds: restoreMissedIds(puzzle, saved.missedIds),
        readCount: restoreReadCount(puzzle, saved.readCount),
        inkedLines: listCompleteLines(puzzle.clues, board),
      };
};

const toSolvedBoard = ({ solution }: Puzzle): Board =>
  solution.map((cells) => cells.map((filled) => (filled ? 'filled' : 'crossed')));

const isTouched = ({ board, mitate }: Attempt): boolean =>
  mitate.missCount > 0 || mitate.hitProgress !== undefined || board.some((cells) => cells.some((mark) => mark !== 'blank'));

/**
 * 絵を描き直す前の盤を、いまの絵のものに直す。
 * - 写し終えていた: 写し終えたまま。絵はいまのものに替え、見立ての経過（朱印）はそのまま残す
 * - 写しかけ: 置いた印は前の絵の数字のものなので、白紙に戻す。当てていた見立ては残し、外しただけなら無かったことにする
 */
const convertFormer = (puzzle: Puzzle, initial: Entry, former: Attempt): Entry => {
  if (isSolved(former.board, puzzle.clues)) return { ...initial, ...former };
  if (puzzle.formerClues !== undefined && isSolved(former.board, puzzle.formerClues)) {
    const board = toSolvedBoard(puzzle);
    return { ...initial, ...former, board, inkedLines: listCompleteLines(puzzle.clues, board) };
  }
  if (!isTouched(former)) return initial;
  return former.mitate.hitProgress === undefined
    ? { ...initial, renewed: true }
    : { ...initial, mitate: former.mitate, mitateOpened: true, renewed: true };
};

/** 写し直しの途中を戻す。写し終えた問題にだけ付く。壊れていれば、無かったことにする */
const restoreRecopy = (puzzle: Puzzle, board: Board, saved: SavedAttempt | undefined): Attempt | undefined => {
  const recopy = saved === undefined || !isSolved(board, puzzle.clues) ? undefined : restoreAttempt(puzzle, saved);
  return recopy === undefined || isSolved(recopy.board, puzzle.clues) ? undefined : recopy;
};

const restoreEntry = (puzzle: Puzzle, initial: Entry, saved: SavedPuzzle): Entry => {
  const attempt = restoreAttempt(puzzle, saved);
  if (attempt === undefined) return initial;
  return saved.edition === puzzle.edition
    ? {
        ...attempt,
        recopy: restoreRecopy(puzzle, attempt.board, saved.recopy),
        renewed: saved.renewed === true,
        keptOpen: saved.keptOpen === true,
      }
    : convertFormer(puzzle, initial, attempt);
};

/** 前の順番で開いていた枠に、開いたままにする目印を付ける。前の順番の先頭と、前の問題を写し終えていたもの */
const keepFormerlyOpen = (session: Session, formerOrderIds: ReadonlyArray<string>): Session => {
  const former = formerOrderIds.map((id) => session.puzzles.findIndex((puzzle) => puzzle.id === id));
  const wasOpen = (index: number): boolean => {
    const position = former.indexOf(index);
    return position === 0 || (position > 0 && isPuzzleSolved(session, former[position - 1] ?? -1));
  };
  return {
    ...session,
    entries: session.entries.map((entry, index) => (wasOpen(index) ? { ...entry, keptOpen: true } : entry)),
  };
};

/**
 * 保存から進行を作る。保存の無い問題、壊れた保存の問題は、最初の状態にする。
 * 選んでいる問題は、解く順番の先頭に戻す。
 * 解く順番を変える前の保存なら、その順番（formerOrderIds）を渡すと、開いていた枠を開いたままにする。
 */
export const restoreSession = (
  puzzles: ReadonlyArray<Puzzle>,
  saved: SavedPuzzles,
  orderIds?: ReadonlyArray<string>,
  formerOrderIds?: ReadonlyArray<string>,
): Session => {
  const initial = createSession(puzzles, orderIds);
  const restored: Session = {
    ...initial,
    entries: initial.entries.map((entry, index) => {
      const puzzle = puzzles[index];
      const savedPuzzle = puzzle === undefined ? undefined : saved[puzzle.id];
      return puzzle === undefined || savedPuzzle === undefined ? entry : restoreEntry(puzzle, entry, savedPuzzle);
    }),
  };
  return formerOrderIds === undefined ? restored : keepFormerlyOpen(restored, formerOrderIds);
};
