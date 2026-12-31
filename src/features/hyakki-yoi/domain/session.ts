/**
 * 遊びの進行。問題を「解く順番」に沿って解き、前の問題を解くと次が開く。
 * 問題ごとに、盤面・元に戻す履歴・見立ての経過を持つ。
 * 解く順番は、問題の並び（puzzles）とは別に渡せる。渡さなければ問題の並びのとおり。
 */
import { createEmptyBoard, isSolved, placeMark } from './board';
import type { Board, PlacedMark } from './board';
import type { MitateRecord } from './play-log';
import type { Puzzle } from './puzzles';
import { computePaintProgress, countUntilMitate, decideSeal } from './seal';
import type { Mitate, Seal } from './seal';

/** 1問ぶんの経過 */
type Entry = {
  readonly board: Board;
  /** 元に戻す先。新しいものが末尾 */
  readonly past: ReadonlyArray<Board>;
  /** やり直す先。次にやり直すものが末尾 */
  readonly future: ReadonlyArray<Board>;
  readonly mitate: Mitate;
  /** 見立てが開いたか。一度開いたら、塗りを消しても閉じない */
  readonly mitateOpened: boolean;
};

export type Session = {
  readonly puzzles: ReadonlyArray<Puzzle>;
  /** 問題ごとの経過。puzzles と同じ並び */
  readonly entries: ReadonlyArray<Entry>;
  /** 解く順番。puzzles の番号を、解く順に並べたもの */
  readonly order: ReadonlyArray<number>;
  /** いま選んでいる問題の番号（0始まり） */
  readonly currentIndex: number;
};

const NO_MITATE: Mitate = { missCount: 0, hitProgress: undefined };

/** id の並びを、puzzles の番号の並びに直す。収録していない id は無視し、並びに無い問題は末尾に回す */
const resolveOrder = (puzzles: ReadonlyArray<Puzzle>, orderIds: ReadonlyArray<string>): ReadonlyArray<number> => {
  const listed = orderIds.map((id) => puzzles.findIndex((puzzle) => puzzle.id === id)).filter((index) => index >= 0);
  const unique = listed.filter((index, position) => listed.indexOf(index) === position);
  return [...unique, ...puzzles.map((_, index) => index).filter((index) => !unique.includes(index))];
};

const createEntries = (puzzles: ReadonlyArray<Puzzle>): Pick<Session, 'puzzles' | 'entries'> => ({
  puzzles,
  entries: puzzles.map((puzzle) => ({
    board: createEmptyBoard(puzzle.clues),
    past: [],
    future: [],
    mitate: NO_MITATE,
    mitateOpened: false,
  })),
});

export const createSession = (
  puzzles: ReadonlyArray<Puzzle>,
  orderIds: ReadonlyArray<string> = puzzles.map((puzzle) => puzzle.id),
): Session => {
  const order = resolveOrder(puzzles, orderIds);
  return { ...createEntries(puzzles), order, currentIndex: order[0] ?? 0 };
};

export const isPuzzleSolved = (session: Session, index: number): boolean => {
  const puzzle = session.puzzles[index];
  const entry = session.entries[index];
  return puzzle !== undefined && entry !== undefined && isSolved(entry.board, puzzle.clues);
};

/** 収録している問題を、すべて解いたか（絵巻の12体がそろったか） */
export const isAllSolved = (session: Session): boolean =>
  session.puzzles.length > 0 && session.puzzles.every((_, index) => isPuzzleSolved(session, index));

/** 写し終えた問題の数 */
export const countSolved = (session: Session): number =>
  session.puzzles.filter((_, index) => isPuzzleSolved(session, index)).length;

/** 印（塗りか×）を1つでも置いた問題か。見立てをした問題も、手を付けたものとして扱う */
const isPuzzleStarted = (session: Session, index: number): boolean => {
  const entry = session.entries[index];
  return (
    entry !== undefined &&
    (entry.board.some((cells) => cells.some((mark) => mark !== 'blank')) ||
      entry.mitate.missCount > 0 ||
      entry.mitate.hitProgress !== undefined)
  );
};

/**
 * 解く順番の先頭は最初から開いている。それ以降は、解く順番で前の問題を解くと開く。
 * 解いた問題と、手を付けた問題は、順番にかかわらず開いている
 * （解く順番を変える前の保存から続けても、写した絵や途中の盤面に入れなくならないように）。
 */
export const isPuzzleUnlocked = (session: Session, index: number): boolean => {
  const position = session.order.indexOf(index);
  const previous = session.order[position - 1];
  return (
    position >= 0 &&
    (previous === undefined ||
      isPuzzleSolved(session, previous) ||
      isPuzzleSolved(session, index) ||
      isPuzzleStarted(session, index))
  );
};

/**
 * 「次の問題へ」で進む問題の番号。解く順番で、いまの問題より後ろにある最初のまだ解いていない問題。
 * 後ろに無ければ、前に残っているまだ解いていない問題のうち、解く順番でいちばん先のもの。
 * すべて解いていれば、無い。
 */
export const getNextIndex = (session: Session, index: number): number | undefined => {
  const position = session.order.indexOf(index);
  if (position < 0) return undefined;
  const isUnsolved = (candidate: number): boolean => !isPuzzleSolved(session, candidate);
  return session.order.slice(position + 1).find(isUnsolved) ?? session.order.slice(0, position).find(isUnsolved);
};

/** 絵巻で続きになる問題の番号。選んでいる問題がまだなら、それ。解き終えていれば、次に解く問題 */
export const getResumeIndex = (session: Session): number | undefined =>
  isPuzzleSolved(session, session.currentIndex) ? getNextIndex(session, session.currentIndex) : session.currentIndex;

export const getCurrentBoard = (session: Session): Board => session.entries[session.currentIndex]?.board ?? [];

export const getMitate = (session: Session, index: number): Mitate => session.entries[index]?.mitate ?? NO_MITATE;

/** 朱印。写し終えるまでは決まらない */
export const getSeal = (session: Session, index: number): Seal | undefined =>
  isPuzzleSolved(session, index) ? decideSeal(getMitate(session, index)) : undefined;

/** 開いている問題へ移る。開いていない番号のときは何も変えない */
export const selectPuzzle = (session: Session, index: number): Session =>
  isPuzzleUnlocked(session, index) ? { ...session, currentIndex: index } : session;

/** 選んでいる問題の経過を作り替える。解き終えた問題は変えない */
const updateCurrentEntry = (session: Session, update: (entry: Entry) => Entry): Session =>
  isPuzzleSolved(session, session.currentIndex)
    ? session
    : { ...session, entries: session.entries.map((entry, index) => (index === session.currentIndex ? update(entry) : entry)) };

const isSameBoard = (a: Board, b: Board): boolean =>
  a.length === b.length && a.every((cells, row) => cells.every((mark, col) => mark === b[row]?.[col]));

/** 見立てが開くまでに、あと塗るマスの数。0 なら開いている */
export const getMitateRemaining = (session: Session, index: number): number => {
  const puzzle = session.puzzles[index];
  const entry = session.entries[index];
  return puzzle === undefined || entry === undefined || entry.mitateOpened ? 0 : countUntilMitate(entry.board, puzzle.solution);
};

/** 選んでいる問題の見立てが開く数に届いていれば、開いたことを覚える */
const openMitateIfReached = (session: Session): Session =>
  getMitateRemaining(session, session.currentIndex) > 0
    ? session
    : updateCurrentEntry(session, (entry) => (entry.mitateOpened ? entry : { ...entry, mitateOpened: true }));

/**
 * 盤面を置き替え、元に戻す履歴に前の盤面を積む（なぞり入力の一筆が、ここで1手になる）。
 * 盤面が変わっていなければ何もしない。
 */
export const commitCurrentBoard = (session: Session, board: Board): Session =>
  openMitateIfReached(
    updateCurrentEntry(session, (entry) =>
      isSameBoard(entry.board, board) ? entry : { ...entry, board, past: [...entry.past, entry.board], future: [] },
    ),
  );

/** 選んでいる問題の盤面に印を置く */
export const markCurrentCell = (session: Session, row: number, col: number, mark: PlacedMark): Session =>
  commitCurrentBoard(session, placeMark(getCurrentBoard(session), row, col, mark));

const getCurrentEntry = (session: Session): Entry | undefined => session.entries[session.currentIndex];

export const canUndo = (session: Session): boolean =>
  !isPuzzleSolved(session, session.currentIndex) && (getCurrentEntry(session)?.past.length ?? 0) > 0;

export const canRedo = (session: Session): boolean =>
  !isPuzzleSolved(session, session.currentIndex) && (getCurrentEntry(session)?.future.length ?? 0) > 0;

/** 元に戻す。回数に上限は無い */
export const undo = (session: Session): Session =>
  updateCurrentEntry(session, (entry) => {
    const previous = entry.past.at(-1);
    return previous === undefined
      ? entry
      : { ...entry, board: previous, past: entry.past.slice(0, -1), future: [...entry.future, entry.board] };
  });

/** やり直す */
export const redo = (session: Session): Session =>
  updateCurrentEntry(session, (entry) => {
    const next = entry.future.at(-1);
    return next === undefined
      ? entry
      : { ...entry, board: next, past: [...entry.past, entry.board], future: entry.future.slice(0, -1) };
  });

/**
 * 見立ての判定。選んでいる問題の答えと比べ、その時点の塗り進み具合を添えて返す。
 * まだ見立てが開いていない問題、すでに正解した問題、写し終えた問題では undefined（受け付けない）。
 */
export const judgeGuess = (session: Session, guessedId: string): MitateRecord | undefined => {
  const puzzle = session.puzzles[session.currentIndex];
  const isClosed =
    isPuzzleSolved(session, session.currentIndex) ||
    getMitateRemaining(session, session.currentIndex) > 0 ||
    getMitate(session, session.currentIndex).hitProgress !== undefined;
  return puzzle === undefined || isClosed
    ? undefined
    : {
        puzzleId: puzzle.id,
        guessedId,
        correct: guessedId === puzzle.id,
        progress: computePaintProgress(getCurrentBoard(session), puzzle.solution),
      };
};

/** 見立てる。外しても罰はなく、盤面はそのまま。外した回数と、正解した時点の塗り進み具合を覚える */
export const guessCurrent = (session: Session, guessedId: string): Session => {
  const record = judgeGuess(session, guessedId);
  return record === undefined
    ? session
    : updateCurrentEntry(session, (entry) => ({
        ...entry,
        mitate: record.correct
          ? { ...entry.mitate, hitProgress: record.progress }
          : { ...entry.mitate, missCount: entry.mitate.missCount + 1 },
      }));
};
