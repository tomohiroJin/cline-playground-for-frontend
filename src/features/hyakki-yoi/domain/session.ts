/**
 * 遊びの進行。問題を順に解き、前の問題を解くと次が開く。
 * 問題ごとに、盤面・元に戻す履歴・見立ての経過を持つ。
 * 進行の保存はまだ無いので、ページを開き直すと最初からになる。
 */
import { createEmptyBoard, isSolved, placeMark } from './board';
import type { Board, PlacedMark } from './board';
import type { MitateRecord } from './play-log';
import type { Puzzle } from './puzzles';
import { computePaintProgress, decideSeal } from './seal';
import type { Mitate, Seal } from './seal';

/** 1問ぶんの経過 */
type Entry = {
  readonly board: Board;
  /** 元に戻す先。新しいものが末尾 */
  readonly past: ReadonlyArray<Board>;
  /** やり直す先。次にやり直すものが末尾 */
  readonly future: ReadonlyArray<Board>;
  readonly mitate: Mitate;
};

export type Session = {
  readonly puzzles: ReadonlyArray<Puzzle>;
  /** 問題ごとの経過。puzzles と同じ並び */
  readonly entries: ReadonlyArray<Entry>;
  /** いま選んでいる問題の番号（0始まり） */
  readonly currentIndex: number;
};

const NO_MITATE: Mitate = { missCount: 0, hitProgress: undefined };

export const createSession = (puzzles: ReadonlyArray<Puzzle>): Session => ({
  puzzles,
  entries: puzzles.map((puzzle) => ({
    board: createEmptyBoard(puzzle.clues),
    past: [],
    future: [],
    mitate: NO_MITATE,
  })),
  currentIndex: 0,
});

export const isPuzzleSolved = (session: Session, index: number): boolean => {
  const puzzle = session.puzzles[index];
  const entry = session.entries[index];
  return puzzle !== undefined && entry !== undefined && isSolved(entry.board, puzzle.clues);
};

/** 1問目は最初から開いている。2問目以降は、前の問題を解くと開く */
export const isPuzzleUnlocked = (session: Session, index: number): boolean =>
  index >= 0 && index < session.puzzles.length && (index === 0 || isPuzzleSolved(session, index - 1));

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

/**
 * 盤面を置き替え、元に戻す履歴に前の盤面を積む（なぞり入力の一筆が、ここで1手になる）。
 * 盤面が変わっていなければ何もしない。
 */
export const commitCurrentBoard = (session: Session, board: Board): Session =>
  updateCurrentEntry(session, (entry) =>
    isSameBoard(entry.board, board) ? entry : { ...entry, board, past: [...entry.past, entry.board], future: [] },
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
 * すでに正解した問題と、写し終えた問題では undefined（受け付けない）。
 */
export const judgeGuess = (session: Session, guessedId: string): MitateRecord | undefined => {
  const puzzle = session.puzzles[session.currentIndex];
  const isClosed =
    isPuzzleSolved(session, session.currentIndex) || getMitate(session, session.currentIndex).hitProgress !== undefined;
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
