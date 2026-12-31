/**
 * 遊びの進行。問題を「解く順番」に沿って解き、前の問題を解くと次が開く。
 * 問題ごとに、盤面・元に戻す履歴・見立ての経過を持つ。
 * 写し終えた問題は「もう一度写す」で写し直せる。写し直しの盤は別に持ち、元の盤と朱印には、写し終えるまで触れない。
 * 解く順番は、問題の並び（puzzles）とは別に渡せる。渡さなければ問題の並びのとおり。
 */
import { createEmptyBoard, isSolved, placeMark } from './board';
import type { Board, PlacedMark } from './board';
import { findNewLines, listCompleteLines } from './line-progress';
import type { BoardLine } from './line-progress';
import type { MitateRecord } from './play-log';
import type { Puzzle } from './puzzles';
import { limitReadable } from './riddle';
import { computePaintProgress, countUntilMitate, decideSeal, pickBetterMitate } from './seal';
import type { Mitate, Seal } from './seal';

/** 1回ぶんの写し */
type Attempt = {
  readonly board: Board;
  /** 元に戻す先。新しいものが末尾 */
  readonly past: ReadonlyArray<Board>;
  /** やり直す先。次にやり直すものが末尾 */
  readonly future: ReadonlyArray<Board>;
  readonly mitate: Mitate;
  /** 見立てが開いたか。一度開いたら、塗りを消しても閉じない */
  readonly mitateOpened: boolean;
  /** 見立てで外した妖怪の id。その札は、もう選べない */
  readonly missedIds: ReadonlyArray<string>;
  /** 控えの続きの、もう読めた字の数。塗りを消しても減らない */
  readonly readCount: number;
  /** 一度でもそろった行・列。同じ行を消してそろえ直しても、字が増えないように覚える（保存はしない） */
  readonly inkedLines: ReadonlyArray<BoardLine>;
};

/** 1問ぶんの経過 */
type Entry = Attempt & {
  /** 写し直しの途中。写し直していなければ無い */
  readonly recopy: Attempt | undefined;
  /** 絵を描き直したので、写しかけの盤を白紙に戻したか */
  readonly renewed: boolean;
  /** 解く順番を変える前に開いていた枠か。前の問題がまだでも、開いたままにする */
  readonly keptOpen: boolean;
};

export type Session = {
  readonly puzzles: ReadonlyArray<Puzzle>;
  /** 問題ごとの経過。puzzles と同じ並び */
  readonly entries: ReadonlyArray<Entry>;
  /** 解く順番。puzzles の番号を、解く順に並べたもの */
  readonly order: ReadonlyArray<number>;
  /** いま選んでいる問題の番号（0始まり） */
  readonly currentIndex: number;
  /** 選んでいる問題を写し直しているところか。盤面の操作と見立ては、写し直しの盤に働く */
  readonly recopying: boolean;
};

const NO_MITATE: Mitate = { missCount: 0, hitProgress: undefined };

/** id の並びを、puzzles の番号の並びに直す。収録していない id は無視し、並びに無い問題は末尾に回す */
const resolveOrder = (puzzles: ReadonlyArray<Puzzle>, orderIds: ReadonlyArray<string>): ReadonlyArray<number> => {
  const listed = orderIds.map((id) => puzzles.findIndex((puzzle) => puzzle.id === id)).filter((index) => index >= 0);
  const unique = listed.filter((index, position) => listed.indexOf(index) === position);
  return [...unique, ...puzzles.map((_, index) => index).filter((index) => !unique.includes(index))];
};

const createAttempt = (puzzle: Puzzle): Attempt => ({
  board: createEmptyBoard(puzzle.clues),
  past: [],
  future: [],
  mitate: NO_MITATE,
  mitateOpened: false,
  missedIds: [],
  readCount: 0,
  inkedLines: listCompleteLines(puzzle.clues, createEmptyBoard(puzzle.clues)),
});

const createEntries = (puzzles: ReadonlyArray<Puzzle>): Pick<Session, 'puzzles' | 'entries'> => ({
  puzzles,
  entries: puzzles.map((puzzle) => ({ ...createAttempt(puzzle), recopy: undefined, renewed: false, keptOpen: false })),
});

export const createSession = (
  puzzles: ReadonlyArray<Puzzle>,
  orderIds: ReadonlyArray<string> = puzzles.map((puzzle) => puzzle.id),
): Session => {
  const order = resolveOrder(puzzles, orderIds);
  return { ...createEntries(puzzles), order, currentIndex: order[0] ?? 0, recopying: false };
};

/** 写し終えた問題か。写し直している途中でも、写し終えたまま変わらない */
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

const hasMarks = ({ board }: Attempt): boolean => board.some((cells) => cells.some((mark) => mark !== 'blank'));

const hasGuessed = ({ mitate }: Attempt): boolean => mitate.missCount > 0 || mitate.hitProgress !== undefined;

/** 選んでいる問題を写し終えて、絵を見せているところか。写し直しているあいだは、そうではない */
export const isCurrentFinished = (session: Session): boolean =>
  !session.recopying && isPuzzleSolved(session, session.currentIndex);

/** いま操作している盤。写し直しているあいだは、写し直しの盤 */
const getActiveAttempt = (session: Session): Attempt | undefined => {
  const entry = session.entries[session.currentIndex];
  return session.recopying ? entry?.recopy : entry;
};

/** 印（塗りか×）を1つでも置いた問題か。見立てをした問題と、写しかけを白紙に戻した問題も、手を付けたものとして扱う */
const isPuzzleStarted = (session: Session, index: number): boolean => {
  const entry = session.entries[index];
  return entry !== undefined && (hasMarks(entry) || hasGuessed(entry) || entry.renewed);
};

/**
 * 解く順番の先頭は最初から開いている。それ以降は、解く順番で前にある問題をすべて解くと開く
 * （すぐ前だけを見ると、前の順番の保存で片輪車を先に写した人に、最後の鵺が先に開いてしまう）。
 * 解いた問題と、手を付けた問題と、解く順番を変える前に開いていた問題は、順番にかかわらず開いている
 * （解く順番を変える前の保存から続けても、写した絵や途中の盤面に入れなくならないように）。
 */
export const isPuzzleUnlocked = (session: Session, index: number): boolean => {
  const position = session.order.indexOf(index);
  return (
    position >= 0 &&
    (session.order.slice(0, position).every((previous) => isPuzzleSolved(session, previous)) ||
      isPuzzleSolved(session, index) ||
      isPuzzleStarted(session, index) ||
      session.entries[index]?.keptOpen === true)
  );
};

/**
 * 「次の問題へ」で進む問題の番号。いまの問題のほかで、まだ解いていない問題のうち、解く順番でいちばん先のもの。
 * すべて解いていれば、無い。
 * いまの問題より後ろから探すと、前の順番の保存で片輪車を先に写した人が、ほかを飛ばして最後の鵺へ進んでしまう。
 */
export const getNextIndex = (session: Session, index: number): number | undefined => {
  if (!session.order.includes(index)) return undefined;
  return session.order.find((candidate) => candidate !== index && !isPuzzleSolved(session, candidate));
};

/** 絵巻で続きになる問題の番号。選んでいる問題がまだなら、それ。解き終えていれば、次に解く問題 */
export const getResumeIndex = (session: Session): number | undefined =>
  isPuzzleSolved(session, session.currentIndex) ? getNextIndex(session, session.currentIndex) : session.currentIndex;

export const getCurrentBoard = (session: Session): Board => getActiveAttempt(session)?.board ?? [];

export const getMitate = (session: Session, index: number): Mitate => session.entries[index]?.mitate ?? NO_MITATE;

/** いま操作している盤での、見立ての経過 */
export const getCurrentMitate = (session: Session): Mitate => getActiveAttempt(session)?.mitate ?? NO_MITATE;

/** いま操作している盤で、見立てを外した妖怪の id */
export const getMissedIds = (session: Session): ReadonlyArray<string> => getActiveAttempt(session)?.missedIds ?? [];

/** 絵を描き直したので白紙に戻した盤を、まだ写し始めていないところか */
export const isBoardRenewed = (session: Session): boolean => {
  const entry = session.entries[session.currentIndex];
  return entry !== undefined && entry.renewed && !hasMarks(entry);
};

/** 朱印。写し終えるまでは決まらない */
export const getSeal = (session: Session, index: number): Seal | undefined =>
  isPuzzleSolved(session, index) ? decideSeal(getMitate(session, index)) : undefined;

const replaceCurrentEntry = (session: Session, update: (entry: Entry) => Entry): Session => ({
  ...session,
  entries: session.entries.map((entry, index) => (index === session.currentIndex ? update(entry) : entry)),
});

/** 写し直しの途中があるか（まだ何も置いていない写し直しは、数えない） */
export const hasRecopy = (session: Session, index: number): boolean => {
  const recopy = session.entries[index]?.recopy;
  return recopy !== undefined && (hasMarks(recopy) || hasGuessed(recopy));
};

/** もう一度写す。写し終えた問題だけ。途中があれば、その続きから */
export const startRecopy = (session: Session): Session => {
  const puzzle = session.puzzles[session.currentIndex];
  return puzzle === undefined || !isCurrentFinished(session)
    ? session
    : {
        ...replaceCurrentEntry(session, (entry) => ({ ...entry, recopy: entry.recopy ?? createAttempt(puzzle) })),
        recopying: true,
      };
};

/** 写し直しを離れる。途中の盤は残すので、あとで続けられる */
export const leaveRecopy = (session: Session): Session => (session.recopying ? { ...session, recopying: false } : session);

/** 写し直しを写し終えていれば、元の盤に収める。朱印は良いほうを残す */
const settleRecopy = (session: Session): Session => {
  const clues = session.puzzles[session.currentIndex]?.clues;
  const recopy = session.recopying ? session.entries[session.currentIndex]?.recopy : undefined;
  return clues === undefined || recopy === undefined || !isSolved(recopy.board, clues)
    ? session
    : {
        ...replaceCurrentEntry(session, (entry) => ({
          ...entry,
          mitate: pickBetterMitate(entry.mitate, recopy.mitate),
          recopy: undefined,
        })),
        recopying: false,
      };
};

/** 開いている問題へ移る。開いていない番号のときは何も変えない */
export const selectPuzzle = (session: Session, index: number): Session =>
  isPuzzleUnlocked(session, index) ? { ...session, currentIndex: index, recopying: false } : session;

/** いま操作している盤の経過を作り替える。写し終えて絵を見せているときは変えない */
const updateActiveAttempt = (session: Session, update: (attempt: Attempt) => Attempt): Session =>
  isCurrentFinished(session)
    ? session
    : settleRecopy(
        replaceCurrentEntry(session, (entry) =>
          session.recopying
            ? { ...entry, recopy: entry.recopy === undefined ? undefined : update(entry.recopy) }
            : { ...entry, ...update(entry) },
        ),
      );

const isSameBoard = (a: Board, b: Board): boolean =>
  a.length === b.length && a.every((cells, row) => cells.every((mark, col) => mark === b[row]?.[col]));

const countRemaining = (puzzle: Puzzle | undefined, attempt: Attempt | undefined): number =>
  puzzle === undefined || attempt === undefined || attempt.mitateOpened ? 0 : countUntilMitate(attempt.board, puzzle.solution);

/** 見立てが開くまでに、あと塗るマスの数。0 なら開いている */
export const getMitateRemaining = (session: Session, index: number): number =>
  countRemaining(session.puzzles[index], session.entries[index]);

/** いま操作している盤で、見立てが開くまでに、あと塗るマスの数 */
export const getCurrentMitateRemaining = (session: Session): number =>
  countRemaining(session.puzzles[session.currentIndex], getActiveAttempt(session));

/** 選んでいる問題の見立てが開く数に届いていれば、開いたことを覚える */
const openMitateIfReached = (session: Session): Session =>
  getCurrentMitateRemaining(session) > 0
    ? session
    : updateActiveAttempt(session, (entry) => (entry.mitateOpened ? entry : { ...entry, mitateOpened: true }));

/** 盤を置き替えたあとの、そろった行・列と、控えの続きの読めた字の数。新しくそろった行・列1本につき1字、いまの塗りの上限まで */
const readRiddle = (puzzle: Puzzle, attempt: Attempt, board: Board): Pick<Attempt, 'readCount' | 'inkedLines'> => {
  const newLines = findNewLines(attempt.inkedLines, listCompleteLines(puzzle.clues, board));
  const limit = limitReadable(board, puzzle.solution, puzzle.riddleOrder);
  return {
    readCount: Math.max(attempt.readCount, Math.min(limit, attempt.readCount + newLines.length)),
    inkedLines: [...attempt.inkedLines, ...newLines],
  };
};

/** 控えの続きの、読めた字の数（いま操作している盤） */
export const getReadCount = (session: Session): number => getActiveAttempt(session)?.readCount ?? 0;

/**
 * 盤面を置き替え、元に戻す履歴に前の盤面を積む（なぞり入力の一筆が、ここで1手になる）。
 * 盤面が変わっていなければ何もしない。
 */
export const commitCurrentBoard = (session: Session, board: Board): Session => {
  const puzzle = session.puzzles[session.currentIndex];
  return openMitateIfReached(
    updateActiveAttempt(session, (entry) =>
      puzzle === undefined || isSameBoard(entry.board, board)
        ? entry
        : { ...entry, ...readRiddle(puzzle, entry, board), board, past: [...entry.past, entry.board], future: [] },
    ),
  );
};

/** 選んでいる問題の盤面に印を置く */
export const markCurrentCell = (session: Session, row: number, col: number, mark: PlacedMark): Session =>
  commitCurrentBoard(session, placeMark(getCurrentBoard(session), row, col, mark));

export const canUndo = (session: Session): boolean =>
  !isCurrentFinished(session) && (getActiveAttempt(session)?.past.length ?? 0) > 0;

export const canRedo = (session: Session): boolean =>
  !isCurrentFinished(session) && (getActiveAttempt(session)?.future.length ?? 0) > 0;

/** 元に戻す。回数に上限は無い */
export const undo = (session: Session): Session =>
  updateActiveAttempt(session, (entry) => {
    const previous = entry.past.at(-1);
    return previous === undefined
      ? entry
      : { ...entry, board: previous, past: entry.past.slice(0, -1), future: [...entry.future, entry.board] };
  });

/** やり直す */
export const redo = (session: Session): Session =>
  updateActiveAttempt(session, (entry) => {
    const next = entry.future.at(-1);
    return next === undefined
      ? entry
      : { ...entry, board: next, past: [...entry.past, entry.board], future: entry.future.slice(0, -1) };
  });

/**
 * 見立ての判定。選んでいる問題の答えと比べ、その時点の塗り進み具合を添えて返す。
 * まだ見立てが開いていない問題、すでに正解した問題、写し終えた問題では undefined（受け付けない）。
 * 札に無い妖怪と、もう外した札も受け付けない。
 */
export const judgeGuess = (session: Session, guessedId: string): MitateRecord | undefined => {
  const puzzle = session.puzzles[session.currentIndex];
  const isClosed =
    isCurrentFinished(session) ||
    getCurrentMitateRemaining(session) > 0 ||
    getCurrentMitate(session).hitProgress !== undefined ||
    getMissedIds(session).includes(guessedId) ||
    puzzle?.candidates?.includes(guessedId) === false;
  return puzzle === undefined || isClosed
    ? undefined
    : {
        puzzleId: puzzle.id,
        guessedId,
        correct: guessedId === puzzle.id,
        progress: computePaintProgress(getCurrentBoard(session), puzzle.solution),
      };
};

/** 見立てる。外しても盤面はそのまま。外した札と回数、正解した時点の塗り進み具合を覚える */
export const guessCurrent = (session: Session, guessedId: string): Session => {
  const record = judgeGuess(session, guessedId);
  return record === undefined
    ? session
    : updateActiveAttempt(session, (attempt) =>
        record.correct
          ? { ...attempt, mitate: { ...attempt.mitate, hitProgress: record.progress } }
          : {
              ...attempt,
              mitate: { ...attempt.mitate, missCount: attempt.mitate.missCount + 1 },
              missedIds: [...attempt.missedIds, guessedId],
            },
      );
};
