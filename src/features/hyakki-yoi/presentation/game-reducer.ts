/**
 * 画面の状態と、その移り変わり（純粋関数）。
 * 進行（session）に加えて、なぞっている途中の一筆・「矛盾を見る」の結果・直前の見立ての結果を持つ。
 */
import type { Board, PlacedMark } from '../domain/board';
import { findContradictions, NO_CONTRADICTIONS } from '../domain/contradictions';
import type { Contradictions } from '../domain/contradictions';
import type { Puzzle } from '../domain/puzzles';
import { restoreSession } from '../domain/saved-progress';
import type { SavedPuzzles } from '../domain/saved-progress';
import {
  commitCurrentBoard,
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

/** 画面。intro: 導入／scroll: 絵巻／puzzle: 問題を解く */
export type Screen = 'intro' | 'scroll' | 'puzzle';

/** 始めるときに渡す、保存してあった進行 */
export type SavedGame = {
  readonly introSeen: boolean;
  readonly puzzles: SavedPuzzles;
};

const NO_SAVED_GAME: SavedGame = { introSeen: false, puzzles: {} };

export type GameState = {
  readonly screen: Screen;
  /** 導入を見終えたか。見終えていれば、次からは絵巻の画面で始める */
  readonly introSeen: boolean;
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
  | { readonly type: 'introClosed' }
  | { readonly type: 'scrollOpened' }
  | { readonly type: 'puzzleSelected'; readonly index: number }
  | { readonly type: 'contradictionsChecked' }
  | { readonly type: 'guessed'; readonly yokaiId: string };

const NOT_CHECKED: Check = { checked: false, contradictions: NO_CONTRADICTIONS };

/**
 * 保存があれば続きから始める。導入を見終えていれば絵巻から、まだなら導入から。
 * 解く順番（問題の id の並び）を渡さなければ、問題の並びのとおりに解く。
 */
export const createGameState = (
  puzzles: ReadonlyArray<Puzzle>,
  saved: SavedGame = NO_SAVED_GAME,
  orderIds?: ReadonlyArray<string>,
): GameState => ({
  screen: saved.introSeen ? 'scroll' : 'intro',
  introSeen: saved.introSeen,
  session: restoreSession(puzzles, saved.puzzles, orderIds),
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

/** 開いている問題を選んで、問題の画面へ移る。開いていない番号のときは何も変えない */
const openPuzzle = (state: GameState, index: number): GameState => {
  const changed = changeBoard(state, (session) => selectPuzzle(session, index));
  return changed.session.currentIndex === index ? { ...changed, screen: 'puzzle', lastGuess: undefined } : state;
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
    case 'introClosed':
      return { ...state, screen: 'scroll', introSeen: true };
    case 'scrollOpened':
      return { ...commitStroke(state), screen: 'scroll' };
    case 'puzzleSelected':
      return openPuzzle(state, action.index);
    case 'contradictionsChecked':
      return checkContradictions(state);
    case 'guessed':
      return guess(state, action.yokaiId);
  }
};
