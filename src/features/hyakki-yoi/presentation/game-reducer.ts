/**
 * 画面の状態と、その移り変わり（純粋関数）。
 * 進行（session）に加えて、なぞっている途中の一筆・「矛盾を見る」の結果・直前の見立ての結果を持つ。
 */
import type { Board, PlacedMark } from '../domain/board';
import { findContradictions, NO_CONTRADICTIONS } from '../domain/contradictions';
import type { Contradictions } from '../domain/contradictions';
import type { Puzzle } from '../domain/puzzles';
import {
  commitCurrentBoard,
  createSession,
  getCurrentBoard,
  guessCurrent,
  isPuzzleSolved,
  judgeGuess,
  markCurrentCell,
  redo,
  selectPuzzle,
  undo,
} from '../domain/session';
import type { Session } from '../domain/session';
import { beginStroke, extendStroke } from '../domain/stroke';
import type { Stroke } from '../domain/stroke';

/** 「矛盾を見る」の結果。checked が false の間は、何も表示しない */
export type Check = {
  readonly checked: boolean;
  readonly contradictions: Contradictions;
};

export type GuessOutcome = 'hit' | 'miss';

export type GameState = {
  readonly session: Session;
  /** なぞっている途中の一筆。指を離すと盤面に確定する */
  readonly stroke: Stroke | undefined;
  /** 押した時点の盤面のもの。盤面が変わるか問題を移ると消す */
  readonly check: Check;
  /** 選んでいる問題での、直前の見立ての結果 */
  readonly lastGuess: GuessOutcome | undefined;
};

export type GameAction =
  | { readonly type: 'strokeStarted'; readonly row: number; readonly col: number; readonly tool: PlacedMark }
  | { readonly type: 'strokeMoved'; readonly row: number; readonly col: number }
  | { readonly type: 'strokeEnded' }
  | { readonly type: 'cellMarked'; readonly row: number; readonly col: number; readonly mark: PlacedMark }
  | { readonly type: 'undone' }
  | { readonly type: 'redone' }
  | { readonly type: 'puzzleSelected'; readonly index: number }
  | { readonly type: 'contradictionsChecked' }
  | { readonly type: 'guessed'; readonly yokaiId: string };

const NOT_CHECKED: Check = { checked: false, contradictions: NO_CONTRADICTIONS };

export const createGameState = (puzzles: ReadonlyArray<Puzzle>): GameState => ({
  session: createSession(puzzles),
  stroke: undefined,
  check: NOT_CHECKED,
  lastGuess: undefined,
});

/** 画面に見せる盤面。なぞっている間は、一筆の途中の盤面 */
export const getVisibleBoard = (state: GameState): Board => state.stroke?.board ?? getCurrentBoard(state.session);

/** なぞっている途中の一筆があれば、盤面に確定する */
const commitStroke = (state: GameState): GameState =>
  state.stroke === undefined
    ? state
    : { ...state, session: commitCurrentBoard(state.session, state.stroke.board), stroke: undefined };

/** 盤面を変える操作。途中の一筆を確定し、矛盾の表示を消してから行う */
const changeBoard = (state: GameState, change: (session: Session) => Session): GameState => {
  const committed = commitStroke(state);
  return { ...committed, session: change(committed.session), check: NOT_CHECKED };
};

const startStroke = (state: GameState, row: number, col: number, tool: PlacedMark): GameState => {
  const committed = commitStroke(state);
  return isPuzzleSolved(committed.session, committed.session.currentIndex)
    ? committed
    : { ...committed, check: NOT_CHECKED, stroke: beginStroke(getCurrentBoard(committed.session), row, col, tool) };
};

const guess = (state: GameState, yokaiId: string): GameState => {
  const record = judgeGuess(state.session, yokaiId);
  return record === undefined
    ? state
    : { ...state, session: guessCurrent(state.session, yokaiId), lastGuess: record.correct ? 'hit' : 'miss' };
};

const checkContradictions = (state: GameState): GameState => {
  const puzzle = state.session.puzzles[state.session.currentIndex];
  return puzzle === undefined
    ? state
    : { ...state, check: { checked: true, contradictions: findContradictions(getVisibleBoard(state), puzzle.clues) } };
};

export const reduceGame = (state: GameState, action: GameAction): GameState => {
  switch (action.type) {
    case 'strokeStarted':
      return startStroke(state, action.row, action.col, action.tool);
    case 'strokeMoved':
      return state.stroke === undefined
        ? state
        : { ...state, stroke: extendStroke(state.stroke, action.row, action.col) };
    case 'strokeEnded':
      return commitStroke(state);
    case 'cellMarked':
      return changeBoard(state, (session) => markCurrentCell(session, action.row, action.col, action.mark));
    case 'undone':
      return changeBoard(state, undo);
    case 'redone':
      return changeBoard(state, redo);
    case 'puzzleSelected':
      return { ...changeBoard(state, (session) => selectPuzzle(session, action.index)), lastGuess: undefined };
    case 'contradictionsChecked':
      return checkContradictions(state);
    case 'guessed':
      return guess(state, action.yokaiId);
  }
};
