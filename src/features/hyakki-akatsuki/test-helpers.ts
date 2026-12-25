/**
 * テスト用の道具。本体のコードからは使わない。
 */
import { createBoarHour } from './domain/boar-hour';
import type { HourBoard } from './domain/boar-hour';
import { createInitialState, resolveTurn } from './domain/turn';
import type { GameState, PlayerAction } from './domain/turn';

/**
 * 2つ目の区切りまで使っていた固定の盤面。
 * 右端から入り、S字に折れて右端へ抜ける道筋を、鬼・傘・目・狐が2手おきに歩く。
 * 最善は 410 点（↓→・↑→→↓↑↑←←↓）。南の端で待つだけなら 50 点。
 */
export const FIXED_BOAR_HOUR: HourBoard = createBoarHour(
  [
    { x: 6, y: 2 },
    { x: 5, y: 2 },
    { x: 4, y: 2 },
    { x: 3, y: 2 },
    { x: 2, y: 2 },
    { x: 1, y: 2 },
    { x: 1, y: 3 },
    { x: 1, y: 4 },
    { x: 2, y: 4 },
    { x: 3, y: 4 },
    { x: 4, y: 4 },
    { x: 5, y: 4 },
    { x: 6, y: 4 },
  ],
  [0, 2, 4, 6]
);

const SYMBOL_ACTIONS: Readonly<Record<string, PlayerAction>> = {
  '↑': { kind: 'move', direction: 'up' },
  '↓': { kind: 'move', direction: 'down' },
  '←': { kind: 'move', direction: 'left' },
  '→': { kind: 'move', direction: 'right' },
  '・': { kind: 'wait' },
};

const ACTION_SYMBOLS: Readonly<Record<string, string>> = { up: '↑', down: '↓', left: '←', right: '→', wait: '・' };

/** 「↓→・↑」のような入力列（・は待機）を手の並びにする */
export const toActions = (sequence: string): ReadonlyArray<PlayerAction> =>
  [...sequence].map((symbol) => SYMBOL_ACTIONS[symbol]);

/** 手の並びを「↓→・↑」のような入力列にする */
export const toSequence = (actions: ReadonlyArray<PlayerAction>): string =>
  actions.map((action) => ACTION_SYMBOLS[action.kind === 'move' ? action.direction : 'wait']).join('');

/** 手の並びを順に打つ。受け付けられない手（見つかったあとなど）は飛ばす */
export const playActions = (board: HourBoard, actions: ReadonlyArray<PlayerAction>): GameState =>
  actions.reduce((state, action) => {
    const result = resolveTurn(board, state, action);
    return result.ok ? result.value : state;
  }, createInitialState(board));

export const playSequence = (board: HourBoard, sequence: string): GameState => playActions(board, toActions(sequence));

// ---- 再生テスト用: ゲームの状態のハッシュ ----

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

// 項目の順を固定して文字列にする
const serialize = (state: GameState): string =>
  [
    state.player.x,
    state.player.y,
    state.step,
    state.status,
    state.score,
    state.streak,
    state.memorized.join('+'),
    state.alerted.join('+'),
  ].join('|');

/** FNV-1a（32ビット）を8桁の16進数で返す */
export const hashState = (state: GameState): string =>
  [...serialize(state)]
    .reduce((hash, character) => Math.imul(hash ^ character.charCodeAt(0), FNV_PRIME) >>> 0, FNV_OFFSET)
    .toString(16)
    .padStart(8, '0');
