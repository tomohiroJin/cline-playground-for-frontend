/**
 * 画面の状態と、その移り変わり（純粋関数）。
 * 進行（session）に加えて、なぞっている途中の一筆・「矛盾を見る」の結果・直前の見立ての結果・
 * 十字カーソルの位置・自動×の設定を持つ。
 * 護符の紋（日替わり）は、12問とは別の進行（talisman）に持つ。画面が talisman の間は、盤面の操作はそちらに働く。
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
  countSolved,
  createSession,
  getCurrentBoard,
  getNextIndex,
  guessCurrent,
  isAllSolved,
  isCurrentFinished,
  judgeGuess,
  leaveRecopy,
  redo,
  selectPuzzle,
  startRecopy,
  undo,
} from '../domain/session';
import type { Session } from '../domain/session';
import { findDueInterlude, listReadableInterludes } from '../domain/stories';
import type { InterludeId, OwnNoteId } from '../domain/stories';
import { beginStroke, extendStroke } from '../domain/stroke';
import type { Stroke } from '../domain/stroke';

/** 「矛盾を見る」の結果。checked が false の間は、何も表示しない */
export type Check = {
  readonly checked: boolean;
  readonly contradictions: Contradictions;
};

export type GuessOutcome = 'hit' | 'miss';

/** 画面。intro: 導入／scroll: 絵巻／puzzle: 問題を解く／interlude: 幕間／ending: 結末／talisman: 護符の紋を解く */
export type Screen = 'intro' | 'scroll' | 'puzzle' | 'interlude' | 'ending' | 'talisman';

/** 開いている幕間 */
export type OpenInterlude = {
  readonly id: InterludeId;
  /** 閉じたあとに進む問題の番号。絵巻から読み返しているときは無い（絵巻へ戻る） */
  readonly nextIndex: number | undefined;
};

/** 始めるときに渡す、保存してあった進行 */
export type SavedGame = {
  readonly introSeen: boolean;
  readonly puzzles: SavedPuzzles;
  /** 完成した行・列に×を置く設定。保存が無ければ入 */
  readonly autoCross?: boolean | undefined;
  /** 結末を見終えたか。保存が無ければ、まだ見ていない */
  readonly endingSeen?: boolean | undefined;
  /** 護符の紋の盤面。保存が無ければ、最初から */
  readonly talisman?: SavedPuzzles | undefined;
  /** 見た幕間。保存が無ければ、まだ何も見ていない */
  readonly seenInterludes?: ReadonlyArray<InterludeId> | undefined;
  /** 結末で選んだ自分の控え */
  readonly ownNote?: OwnNoteId | undefined;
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
  /** 見た幕間 */
  readonly seenInterludes: ReadonlyArray<InterludeId>;
  /** 画面が interlude のときに開いている幕間 */
  readonly interlude: OpenInterlude | undefined;
  /** 結末で選んだ自分の控え。選ぶまでは無い */
  readonly ownNote: OwnNoteId | undefined;
  /** 護符の紋（日替わり）の進行。問題は、その日の1問だけ。紋を渡さずに始めたときは、問題が無い */
  readonly talisman: Session;
  /** 写し終えた直後か。絵を見せる位置へ送り、続けてのタップを受け止めるあいだだけ true */
  readonly finishing: boolean;
};

export type GameAction =
  | { readonly type: 'strokeStarted'; readonly row: number; readonly col: number; readonly tool: PlacedMark }
  | { readonly type: 'strokeMoved'; readonly row: number; readonly col: number }
  | { readonly type: 'strokeEnded' }
  | { readonly type: 'cellMarked'; readonly row: number; readonly col: number; readonly mark: PlacedMark }
  | { readonly type: 'undone' }
  | { readonly type: 'redone' }
  | { readonly type: 'introClosed' }
  | { readonly type: 'introOpened' }
  | { readonly type: 'nextRequested' }
  | { readonly type: 'recopyStarted' }
  | { readonly type: 'interludeOpened'; readonly id: InterludeId }
  | { readonly type: 'interludeClosed' }
  | { readonly type: 'ownNoteChosen'; readonly id: OwnNoteId }
  | { readonly type: 'scrollOpened' }
  | { readonly type: 'puzzleSelected'; readonly index: number }
  | { readonly type: 'contradictionsChecked' }
  | { readonly type: 'guessed'; readonly yokaiId: string }
  | { readonly type: 'cursorMoved'; readonly row: number; readonly col: number }
  | { readonly type: 'autoCrossToggled' }
  | { readonly type: 'endingOpened' }
  | { readonly type: 'endingClosed' }
  | { readonly type: 'talismanOpened' }
  | { readonly type: 'finishSettled' };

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
  talisman?: Puzzle,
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
    seenInterludes: saved.seenInterludes ?? [],
    interlude: undefined,
    ownNote: saved.ownNote,
    talisman: talisman === undefined ? createSession([]) : restoreSession([talisman], saved.talisman ?? {}),
    finishing: false,
  };
  return saved.introSeen ? goHome(state) : state;
};

/** いま盤面を操作している進行。護符の紋の画面ならその日の紋、ほかは12問 */
export const getActiveSession = (state: GameState): Session =>
  state.screen === 'talisman' ? state.talisman : state.session;

const withActiveSession = (state: GameState, session: Session): GameState =>
  state.screen === 'talisman' ? { ...state, talisman: session } : { ...state, session };

/** 画面に見せる盤面。なぞっている間は、一筆の途中の盤面 */
export const getVisibleBoard = (state: GameState): Board => state.stroke?.board ?? getCurrentBoard(getActiveSession(state));

/** カーソルを動かす。選んでいる問題の盤面の外なら動かさない */
const moveCursorTo = (state: GameState, row: number, col: number): GameState => {
  const active = getActiveSession(state);
  const clues = active.puzzles[active.currentIndex]?.clues;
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
    : {
        ...withActiveSession(state, commitBoard(state, getActiveSession(state), state.stroke.board)),
        stroke: undefined,
      };

/** 盤面を変える操作。途中の一筆を確定し、矛盾の表示を消してから行う */
const changeBoard = (state: GameState, change: (session: Session) => Session): GameState => {
  const committed = commitStroke(state);
  return { ...withActiveSession(committed, change(getActiveSession(committed))), check: NOT_CHECKED };
};

const markCell = (state: GameState, row: number, col: number, mark: PlacedMark): GameState =>
  moveCursorTo(
    changeBoard(state, (session) =>
      isCurrentFinished(session)
        ? session
        : commitBoard(state, session, placeMark(getCurrentBoard(session), row, col, mark)),
    ),
    row,
    col,
  );

const startStroke = (state: GameState, row: number, col: number, tool: PlacedMark): GameState => {
  const committed = commitStroke(state);
  const active = getActiveSession(committed);
  return isCurrentFinished(active)
    ? committed
    : moveCursorTo(
        { ...committed, check: NOT_CHECKED, stroke: beginStroke(getCurrentBoard(active), row, col, tool) },
        row,
        col,
      );
};

/** 開いている問題を選んで、問題の画面へ移る。開いていない番号のときは何も変えない */
const openPuzzle = (state: GameState, index: number): GameState => {
  const committed = commitStroke(state);
  const session = selectPuzzle(committed.session, index);
  return session.currentIndex === index
    ? { ...committed, session, check: NOT_CHECKED, screen: 'puzzle', lastGuess: undefined, cursor: TOP_LEFT }
    : state;
};

/** 幕間の画面へ移り、見たことを覚える */
const showInterlude = (state: GameState, interlude: OpenInterlude): GameState => ({
  ...state,
  screen: 'interlude',
  interlude,
  seenInterludes: state.seenInterludes.includes(interlude.id) ? state.seenInterludes : [...state.seenInterludes, interlude.id],
});

/** 「次の問題へ」。写した数が幕間の数にちょうど届いていて、まだ見ていなければ、先に幕間を出す */
const goNext = (state: GameState): GameState => {
  const nextIndex = getNextIndex(state.session, state.session.currentIndex);
  if (state.screen !== 'puzzle' || nextIndex === undefined || !isCurrentFinished(state.session)) return state;
  const due = findDueInterlude(countSolved(state.session), state.seenInterludes);
  return due === undefined ? openPuzzle(state, nextIndex) : showInterlude(state, { id: due.id, nextIndex });
};

/** 絵巻から幕間を読み返す。写した数が届いていない幕間は開かない */
const reopenInterlude = (state: GameState, id: InterludeId): GameState =>
  listReadableInterludes(countSolved(state.session)).some((interlude) => interlude.id === id)
    ? showInterlude(state, { id, nextIndex: undefined })
    : state;

/** 幕間を閉じる。「次の問題へ」の途中なら次の問題へ、読み返しなら絵巻へ */
const closeInterlude = (state: GameState): GameState => {
  const nextIndex = state.interlude?.nextIndex;
  const closed: GameState = { ...state, interlude: undefined, screen: 'scroll' };
  return nextIndex === undefined ? closed : openPuzzle(closed, nextIndex);
};

/** もう一度写す。写し終えた絵を見せているときだけ。元の絵と朱印はそのまま残る */
const recopy = (state: GameState): GameState =>
  state.screen !== 'puzzle' || !isCurrentFinished(state.session)
    ? state
    : { ...state, session: startRecopy(state.session), check: NOT_CHECKED, lastGuess: undefined, cursor: TOP_LEFT, finishing: false };

/** 盤を離れる。途中の一筆を確定し、写し直しの途中なら、元の写し終えた状態に戻す（途中の盤は残る） */
const leaveBoard = (state: GameState): GameState => {
  const committed = commitStroke(state);
  return { ...committed, session: leaveRecopy(committed.session) };
};

/** 護符の紋の画面へ移る。紋を渡さずに始めたときは何も変えない */
const openTalisman = (state: GameState): GameState =>
  state.talisman.puzzles.length === 0
    ? state
    : { ...commitStroke(state), check: NOT_CHECKED, screen: 'talisman', lastGuess: undefined, cursor: TOP_LEFT };

/** 見立て。護符の紋には名前が無いので、見立てはできない */
const guess = (state: GameState, yokaiId: string): GameState => {
  const record = state.screen === 'talisman' ? undefined : judgeGuess(state.session, yokaiId);
  return record === undefined
    ? state
    : { ...state, session: guessCurrent(state.session, yokaiId), lastGuess: record.correct ? 'hit' : 'miss' };
};

const checkContradictions = (state: GameState): GameState => {
  const active = getActiveSession(state);
  const puzzle = active.puzzles[active.currentIndex];
  return puzzle === undefined
    ? state
    : { ...state, check: { checked: true, contradictions: findContradictions(getVisibleBoard(state), puzzle.clues) } };
};

const applyAction = (state: GameState, action: GameAction): GameState => {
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
    case 'introOpened':
      return { ...state, screen: 'intro' };
    case 'nextRequested':
      return goNext(state);
    case 'recopyStarted':
      return recopy(state);
    case 'interludeOpened':
      return reopenInterlude(state, action.id);
    case 'interludeClosed':
      return closeInterlude(state);
    case 'ownNoteChosen':
      return isAllSolved(state.session) ? { ...state, ownNote: action.id } : state;
    case 'scrollOpened':
      return goHome(leaveBoard(state));
    case 'endingOpened':
      return isAllSolved(state.session) ? { ...leaveBoard(state), screen: 'ending' } : state;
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
    case 'talismanOpened':
      return openTalisman(state);
    case 'autoCrossToggled':
      return { ...state, autoCross: !state.autoCross };
    case 'finishSettled':
      return { ...state, finishing: false };
  }
};

const isActiveSolved = (state: GameState): boolean => isCurrentFinished(getActiveSession(state));

/** 同じ画面・同じ問題のまま、写し終えたか。画面や問題を移ったら、写し終えた直後ではなくなる */
const decideFinishing = (before: GameState, after: GameState): boolean => {
  const stays =
    before.screen === after.screen && getActiveSession(before).currentIndex === getActiveSession(after).currentIndex;
  return stays && (after.finishing || (!isActiveSolved(before) && isActiveSolved(after)));
};

export const reduceGame = (state: GameState, action: GameAction): GameState => {
  const next = applyAction(state, action);
  const finishing = decideFinishing(state, next);
  return finishing === next.finishing ? next : { ...next, finishing };
};
