/**
 * テスト用の道具。本体のコードからは使わない。
 */
import { countChoices } from './domain/choices';
import { createBoarHour } from './domain/hour-board';
import { SCORE } from './domain/rules';
import type { HourBoard } from './domain/hour-board';
import { NO_CHARMS, STARTING_CHARMS, createInitialState, resolveTurn } from './domain/turn';
import type { Charms, GameState, PlayerAction } from './domain/turn';
import type { YokaiId } from './domain/yokai';

/** 手書きの小さな盤面に足す、刻の決まりの既定値（亥の刻と同じ。辻の妖怪も朝日もない） */
export const BOARD_BASE = {
  hour: 'boar',
  tsuji: undefined,
  sunriseTurns: 0,
  surviveBonus: SCORE.hourSurvived,
} as const;

/**
 * 2つ目の区切りまで使っていた固定の盤面。
 * 右端から入り、S字に折れて右端へ抜ける道筋を、鬼・傘・目・狐が2手おきに歩く。
 * 御札を使わない最善は 410 点（↓→・↑→→↓↑↑←←↓）。南の端で待つだけなら 50 点。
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

const SONG_MARK = '♪';

/** 「↓→・↑」のような入力列（・は待機）を手の並びにする。「♪↑」は、歌いながらの手 */
export const toActions = (sequence: string): ReadonlyArray<PlayerAction> =>
  (sequence.match(/♪?[↑↓←→・]/gu) ?? []).map((token) =>
    token.startsWith(SONG_MARK) ? { ...SYMBOL_ACTIONS[token.slice(1)], song: true } : SYMBOL_ACTIONS[token]
  );

/** 手の並びを「↓→・↑」のような入力列にする */
export const toSequence = (actions: ReadonlyArray<PlayerAction>): string =>
  actions
    .map((action) => `${action.song ? SONG_MARK : ''}${ACTION_SYMBOLS[action.kind === 'move' ? action.direction : 'wait']}`)
    .join('');

/** 手の並びを順に打つ。受け付けられない手（見つかったあとなど）は飛ばす */
export const playActions = (
  board: HourBoard,
  actions: ReadonlyArray<PlayerAction>,
  charms: Charms = STARTING_CHARMS
): GameState =>
  actions.reduce((state, action) => {
    const result = resolveTurn(board, state, action);
    return result.ok ? result.value : state;
  }, createInitialState(board, charms));

export const playSequence = (board: HourBoard, sequence: string, charms: Charms = STARTING_CHARMS): GameState =>
  playActions(board, toActions(sequence), charms);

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
    state.charms.collar,
    state.charms.song,
    state.guarded,
    state.waitStreak,
    state.trail.map((position) => `${position.x},${position.y}`).join('+'),
  ].join('|');

/** FNV-1a（32ビット）を8桁の16進数で返す */
export const hashState = (state: GameState): string =>
  [...serialize(state)]
    .reduce((hash, character) => Math.imul(hash ^ character.charCodeAt(0), FNV_PRIME) >>> 0, FNV_OFFSET)
    .toString(16)
    .padStart(8, '0');

// ---- 計測用: 「見覚えできる手と安全な手が分かれていた手番」の数 ----

export type SplitTally = { readonly split: number; readonly turns: number };

/** 手順の各手番のうち、「見覚えできる手」と「見覚えにならない安全な手」の両方があった手番の数 */
export const countSplitTurns = (
  board: HourBoard,
  route: ReadonlyArray<PlayerAction>,
  from: GameState = createInitialState(board)
): SplitTally => {
  const tally = route.reduce(
    (current, action) => {
      if (current.state.status !== 'playing') return current;
      const { safeMoves, memorizeMoves } = countChoices(board, current.state);
      const result = resolveTurn(board, current.state, action);
      return {
        state: result.ok ? result.value : current.state,
        split: current.split + (memorizeMoves > 0 && safeMoves > memorizeMoves ? 1 : 0),
        turns: current.turns + 1,
      };
    },
    { state: from, split: 0, turns: 0 }
  );
  return { split: tally.split, turns: tally.turns };
};

export const addTallies = (tallies: ReadonlyArray<SplitTally>): SplitTally =>
  tallies.reduce((total, tally) => ({ split: total.split + tally.split, turns: total.turns + tally.turns }), { split: 0, turns: 0 });

/**
 * 1盤面の判定で、最善点の探索が調べてよい状態の数の上限（「1盤面の判定が100ミリ秒以内」に当たる量）。
 * 根拠は domain/evaluate.test.ts の「判定の重さ」と README にある。
 */
export const MAX_EXPLORED_STATES = 42000;

// ---- 手がかりの確かめ用: 御札を1枚も使わずに、見覚えられる妖怪 ----

const ANY_ACTIONS: ReadonlyArray<PlayerAction> = Object.values(SYMBOL_ACTIONS);

// 次の手の結果に関わる項目だけで、同じ状態をまとめる
const reachKeyOf = ({ player, alerted, waitStreak, trail }: GameState, hasOkami: boolean): string =>
  JSON.stringify([player, alerted, ...(hasOkami ? [waitStreak, trail] : [])]);

/** 見つからずに届く状態を、1手ずつすべてたどって集める */
export const memorizableWithoutCharms = (board: HourBoard): ReadonlyArray<YokaiId> => {
  const hasOkami = board.tsuji?.kind === 'okami';
  const start: ReadonlyArray<GameState> = [createInitialState(board, NO_CHARMS)];
  const { found } = Array.from({ length: board.turnLimit }).reduce<{
    readonly states: ReadonlyArray<GameState>;
    readonly found: ReadonlySet<YokaiId>;
  }>(
    ({ states, found: before }) => {
      const reached = states.flatMap((state) =>
        ANY_ACTIONS.flatMap((action) => {
          const result = resolveTurn(board, state, action);
          return result.ok && result.value.status !== 'caught' ? [result.value] : [];
        })
      );
      return {
        // 覚えた数で歌をもらわないよう、毎手、見覚えと御札を空に戻す
        states: [
          ...new Map(
            reached.map((state) => [reachKeyOf(state, hasOkami), { ...state, memorized: [], charms: NO_CHARMS }])
          ).values(),
        ],
        found: new Set([...before, ...reached.flatMap(({ alerted }) => alerted)]),
      };
    },
    { states: start, found: new Set() }
  );
  return [...found];
};
