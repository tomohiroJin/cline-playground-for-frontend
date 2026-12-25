/**
 * 遊びの進行。問題を順に解き、前の問題を解くと次が開く。
 * 保存はまだ無いので、ページを開き直すと最初からになる。
 */
import { createEmptyBoard, isSolved, placeMark } from './board';
import type { Board, PlacedMark } from './board';
import type { Puzzle } from './puzzles';

export type Session = {
  readonly puzzles: ReadonlyArray<Puzzle>;
  /** 問題ごとの盤面。puzzles と同じ並び */
  readonly boards: ReadonlyArray<Board>;
  /** いま選んでいる問題の番号（0始まり） */
  readonly currentIndex: number;
};

export const createSession = (puzzles: ReadonlyArray<Puzzle>): Session => ({
  puzzles,
  boards: puzzles.map((puzzle) => createEmptyBoard(puzzle.clues)),
  currentIndex: 0,
});

export const isPuzzleSolved = (session: Session, index: number): boolean => {
  const puzzle = session.puzzles[index];
  const board = session.boards[index];
  return puzzle !== undefined && board !== undefined && isSolved(board, puzzle.clues);
};

/** 1問目は最初から開いている。2問目以降は、前の問題を解くと開く */
export const isPuzzleUnlocked = (session: Session, index: number): boolean =>
  index >= 0 && index < session.puzzles.length && (index === 0 || isPuzzleSolved(session, index - 1));

export const getCurrentBoard = (session: Session): Board => session.boards[session.currentIndex] ?? [];

/** 開いている問題へ移る。開いていない番号のときは何も変えない */
export const selectPuzzle = (session: Session, index: number): Session =>
  isPuzzleUnlocked(session, index) ? { ...session, currentIndex: index } : session;

/** 選んでいる問題の盤面に印を置く。解き終えた問題の盤面は変えない */
export const markCurrentCell = (session: Session, row: number, col: number, mark: PlacedMark): Session =>
  isPuzzleSolved(session, session.currentIndex)
    ? session
    : {
        ...session,
        boards: session.boards.map((board, index) =>
          index === session.currentIndex ? placeMark(board, row, col, mark) : board,
        ),
      };
