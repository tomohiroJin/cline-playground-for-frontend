/**
 * 画面の状態と、その移り変わり（純粋関数）。
 * 進行（session）に加えて、なぞっている途中の一筆・「矛盾を見る」の結果・直前の見立ての結果・
 * 十字カーソルの位置・自動×の設定を持つ。
 */
import { crossCompletedLines } from '../domain/auto-cross';
import { placeMark } from '../domain/board';
import type { Board, PlacedMark } from '../domain/board';
import { findContradictions, NO_CONTRADICTIONS } from '../domain/contradictions';
import type { Contradictions } from '../domain/contradictions';
import type { Cursor } from '../domain/cursor';
import type { Puzzle } from '../domain/puzzles';
import { restoreSession } from '../domain/saved-progress';
import type { SavedPuzzles } from '../domain/saved-progress';
import {
  commitCurrentBoard,
  getCurrentBoard,
  guessCurrent,
  isAllSolved,
  isPuzzleSolved,
  judgeGuess,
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

/** 画面。intro: 導入／scroll: 絵巻／puzzle: 問題を解く／ending: 結末 */
export type Screen = 'intro' | 'scroll' | 'puzzle' | 'ending';

/** 始めるときに渡す、保存してあった進行 */
export type SavedGame = {
  readonly introSeen: boolean;
  readonly puzzles: SavedPuzzles;
  /** 完成した行・列に×を置く設定。保存が無ければ入 */
  readonly autoCross?: boolean | undefined;
  /** 結末を見終えたか。保存が無ければ、まだ見ていない */
  readonly endingSeen?: boolean | undefined;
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
  /** 十字カーソル（選択中のマス）。選んでいる問題の盤面の中に収める */
  readonly cursor: Cursor;
  /** 完成した行・列の残りのマスに、自動で×を置くか */
  readonly autoCross: boolean;
  /** 結末を見終えたか。12体がそろって、まだ見ていなければ、絵巻へ戻るときに結末を出す */
  readonly endingSeen: boolean;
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
  | { readonly type: 'guessed'; readonly yokaiId: string }
  | { readonly type: 'cursorMoved'; readonly row: number; readonly col: number }
  | { readonly type: 'autoCrossToggled' }
  | { readonly type: 'endingOpened' }
  | { readonly type: 'endingClosed' };

const NOT_CHECKED: Check = { checked: false, contradictions: NO_CONTRADICTIONS };

const TOP_LEFT: Cursor = { row: 0, col: 0 };

/** 絵巻へ戻る。12体がそろって、まだ結末を見ていなければ、先に結末を出す */
const goHome = (state: GameState): GameState => ({
  ...state,
  screen: isAllSolved(state.session) && !state.endingSeen ? 'ending' : 'scroll',
});

/**
 * 保存があれば続きから始める。導入を見終えていれば絵巻から、まだなら導入から。
 * 解く順番（問題の id の並び）を渡さなければ、問題の並びのとおりに解く。
 */
export const createGameState = (
  puzzles: ReadonlyArray<Puzzle>,
  saved: SavedGame = NO_SAVED_GAME,
  orderIds?: ReadonlyArray<string>,
): GameState => {
  const state: GameState = {
    screen: 'intro',
    introSeen: saved.introSeen,
    session: restoreSession(puzzles, saved.puzzles, orderIds),
    stroke: undefined,
    check: NOT_CHECKED,
    lastGuess: undefined,
    cursor: TOP_LEFT,
    autoCross: saved.autoCross ?? true,
    endingSeen: saved.endingSeen ?? false,
  };
  return saved.introSeen ? goHome(state) : state;
};

/** 画面に見せる盤面。なぞっている間は、一筆の途中の盤面 */
export const getVisibleBoard = (state: GameState): Board => state.stroke?.board ?? getCurrentBoard(state.session);

/** カーソルを動かす。選んでいる問題の盤面の外なら動かさない */
const moveCursorTo = (state: GameState, row: number, col: number): GameState => {
  const clues = state.session.puzzles[state.session.currentIndex]?.clues;
  const inside = clues !== undefined && row >= 0 && row < clues.rows.length && col >= 0 && col < clues.cols.length;
  return inside ? { ...state, cursor: { row, col } } : state;
};

/**
 * 盤面を置き替えて1手にする。自動×が入なら、この一手で完成した行・列に×を置いてから確定する
 * （×も同じ1手に入るので、元に戻すと一緒に戻る）。
 */
const commitBoard = (state: GameState, session: Session, board: Board): Session => {
  const clues = session.puzzles[session.currentIndex]?.clues;
  const settled =
    state.autoCross && clues !== undefined ? crossCompletedLines(getCurrentBoard(session), board, clues) : board;
  return commitCurrentBoard(session, settled);
};

/** なぞっている途中の一筆があれば、盤面に確定する */
const commitStroke = (state: GameState): GameState =>
  state.stroke === undefined
    ? state
    : { ...state, session: commitBoard(state, state.session, state.stroke.board), stroke: undefined };

/** 盤面を変える操作。途中の一筆を確定し、矛盾の表示を消してから行う */
const changeBoard = (state: GameState, change: (session: Session) => Session): GameState => {
  const committed = commitStroke(state);
  return { ...committed, session: change(committed.session), check: NOT_CHECKED };
};

const markCell = (state: GameState, row: number, col: number, mark: PlacedMark): GameState =>
  moveCursorTo(
    changeBoard(state, (session) =>
      isPuzzleSolved(session, session.currentIndex)
        ? session
        : commitBoard(state, session, placeMark(getCurrentBoard(session), row, col, mark)),
    ),
    row,
    col,
  );

const startStroke = (state: GameState, row: number, col: number, tool: PlacedMark): GameState => {
  const committed = commitStroke(state);
  return isPuzzleSolved(committed.session, committed.session.currentIndex)
    ? committed
    : moveCursorTo(
        { ...committed, check: NOT_CHECKED, stroke: beginStroke(getCurrentBoard(committed.session), row, col, tool) },
        row,
        col,
      );
};

/** 開いている問題を選んで、問題の画面へ移る。開いていない番号のときは何も変えない */
const openPuzzle = (state: GameState, index: number): GameState => {
  const changed = changeBoard(state, (session) => selectPuzzle(session, index));
  return changed.session.currentIndex === index
    ? { ...changed, screen: 'puzzle', lastGuess: undefined, cursor: TOP_LEFT }
    : state;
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
        : moveCursorTo({ ...state, stroke: extendStroke(state.stroke, action.row, action.col) }, action.row, action.col);
    case 'strokeEnded':
      return commitStroke(state);
    case 'cellMarked':
      return markCell(state, action.row, action.col, action.mark);
    case 'undone':
      return changeBoard(state, undo);
    case 'redone':
      return changeBoard(state, redo);
    case 'introClosed':
      return goHome({ ...state, introSeen: true });
    case 'scrollOpened':
      return goHome(commitStroke(state));
    case 'endingOpened':
      return isAllSolved(state.session) ? { ...commitStroke(state), screen: 'ending' } : state;
    case 'endingClosed':
      return { ...state, screen: 'scroll', endingSeen: true };
    case 'puzzleSelected':
      return openPuzzle(state, action.index);
    case 'contradictionsChecked':
      return checkContradictions(state);
    case 'guessed':
      return guess(state, action.yokaiId);
    case 'cursorMoved':
      return moveCursorTo(state, action.row, action.col);
    case 'autoCrossToggled':
      return { ...state, autoCross: !state.autoCross };
  }
};
