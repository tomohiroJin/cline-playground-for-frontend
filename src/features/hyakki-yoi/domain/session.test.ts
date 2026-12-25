import { computeClues } from './clues';
import type { Puzzle } from './puzzles';
import {
  createSession,
  getCurrentBoard,
  isPuzzleSolved,
  isPuzzleUnlocked,
  markCurrentCell,
  selectPuzzle,
} from './session';
import type { Session } from './session';

const definePuzzle = (id: string, rows: ReadonlyArray<string>): Puzzle => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { id, name: id, solution, clues: computeClues(solution) };
};

/** 1問目は左上の1マス、2問目は上の行の2マスを塗ると完成する */
const PUZZLES = [definePuzzle('first', ['#.', '..']), definePuzzle('second', ['##', '..'])];

const solveFirst = (session: Session): Session => markCurrentCell(session, 0, 0, 'filled');

describe('createSession', () => {
  it('1問目を選んだ状態で始まる', () => {
    expect(createSession(PUZZLES).currentIndex).toBe(0);
  });

  it('どの問題も解いていない状態で始まる', () => {
    const session = createSession(PUZZLES);

    expect(PUZZLES.map((_, index) => isPuzzleSolved(session, index))).toEqual([false, false]);
  });
});

describe('isPuzzleUnlocked（前の問題を解くと次が開く）', () => {
  it('はじめは1問目だけが開いている', () => {
    const session = createSession(PUZZLES);

    expect(PUZZLES.map((_, index) => isPuzzleUnlocked(session, index))).toEqual([true, false]);
  });

  it('1問目を解くと2問目が開く', () => {
    const session = solveFirst(createSession(PUZZLES));

    expect(isPuzzleUnlocked(session, 1)).toBe(true);
  });

  it('収録していない番号は開いていない', () => {
    expect(isPuzzleUnlocked(createSession(PUZZLES), 2)).toBe(false);
  });
});

describe('markCurrentCell', () => {
  it('選んでいる問題の盤面に印を置く', () => {
    const session = markCurrentCell(createSession(PUZZLES), 1, 1, 'crossed');

    expect(getCurrentBoard(session)).toEqual([
      ['blank', 'blank'],
      ['blank', 'crossed'],
    ]);
  });

  it('数字のとおりに塗ると、その問題が解けたことになる', () => {
    expect(isPuzzleSolved(solveFirst(createSession(PUZZLES)), 0)).toBe(true);
  });

  it('解き終えた問題の盤面は、もう変わらない', () => {
    const solved = solveFirst(createSession(PUZZLES));

    expect(markCurrentCell(solved, 1, 1, 'filled')).toEqual(solved);
  });
});

describe('selectPuzzle', () => {
  it('開いている問題へ移る', () => {
    const session = selectPuzzle(solveFirst(createSession(PUZZLES)), 1);

    expect(session.currentIndex).toBe(1);
  });

  it('まだ開いていない問題へは移らない', () => {
    const session = selectPuzzle(createSession(PUZZLES), 1);

    expect(session.currentIndex).toBe(0);
  });

  it('別の問題へ移っても、置いた印は残る', () => {
    const solved = solveFirst(createSession(PUZZLES));
    const marked = markCurrentCell(selectPuzzle(solved, 1), 0, 0, 'filled');

    const returned = selectPuzzle(selectPuzzle(marked, 0), 1);

    expect(getCurrentBoard(returned)).toEqual([
      ['filled', 'blank'],
      ['blank', 'blank'],
    ]);
  });
});
