/**
 * 1手の解決（.docs/hyakki-20261225-01/design.md「1手の解決順」。御札と辻の妖怪はまだ無い）。
 *  1. プレイヤーが上下左右に1マス動く、または待機する
 *  2. 行列が道筋を1マス進む
 *  3. 新しい配置で危険マスにいれば、見つかって終了する
 *  4. 見つからず、上下左右の隣に妖怪がいれば、その形を見覚える。
 *     見覚えた妖怪は、次の1手に限り上下左右の隣も危険マスに加わる（気づかれる）
 * 乱数も時刻も使わない。同じ状態と同じ手からは、いつも同じ結果になる。
 */
import { isWalkable } from './boar-hour';
import type { HourBoard } from './boar-hour';
import { adjacentYokaiAt, isDangerAt } from './danger';
import { movePosition } from './position';
import type { Direction, Position } from './position';
import { SCORE, scoreSightings } from './score';
import type { YokaiId } from './yokai';

export type GameStatus = 'playing' | 'survived' | 'caught';

export type GameState = {
  readonly player: Position;
  /** 済んだ手数 */
  readonly step: number;
  readonly status: GameStatus;
  readonly score: number;
  /** 直前の手まで、何手続けて見覚えたか */
  readonly streak: number;
  /** 見覚えた種（見覚えた順） */
  readonly memorized: ReadonlyArray<YokaiId>;
  /** 直前の手で見覚えられて、次の1手のあいだ気づいている妖怪 */
  readonly alerted: ReadonlyArray<YokaiId>;
};

export type PlayerAction =
  | { readonly kind: 'move'; readonly direction: Direction }
  | { readonly kind: 'wait' };

/** blocked: 入れないマスへ動こうとした。finished: すでに終了している */
export type TurnError = 'blocked' | 'finished';

export type TurnResult =
  | { readonly ok: true; readonly value: GameState }
  | { readonly ok: false; readonly error: TurnError };

const fail = (error: TurnError): TurnResult => ({ ok: false, error });

export const createInitialState = (board: HourBoard): GameState => ({
  player: board.playerStart,
  step: 0,
  status: 'playing',
  score: 0,
  streak: 0,
  memorized: [],
  alerted: [],
});

const destinationOf = (player: Position, action: PlayerAction): Position =>
  action.kind === 'move' ? movePosition(player, action.direction) : player;

const addNewSpecies = (memorized: ReadonlyArray<YokaiId>, sighted: ReadonlyArray<YokaiId>): ReadonlyArray<YokaiId> => [
  ...memorized,
  ...sighted.filter((yokai) => !memorized.includes(yokai)),
];

// 見つからなかった手の後始末: 見覚え、得点、手数の上限の判定
const settleSafeTurn = (board: HourBoard, state: GameState, player: Position, step: number): GameState => {
  const sighted = adjacentYokaiAt(board, step, player);
  const streak = sighted.length > 0 ? state.streak + 1 : 0;
  const hasSurvived = step >= board.turnLimit;
  return {
    player,
    step,
    status: hasSurvived ? 'survived' : 'playing',
    score:
      state.score +
      scoreSightings({ sighted, memorized: state.memorized, streak }) +
      (hasSurvived ? SCORE.hourSurvived : 0),
    streak,
    memorized: addNewSpecies(state.memorized, sighted),
    alerted: sighted,
  };
};

export const resolveTurn = (board: HourBoard, state: GameState, action: PlayerAction): TurnResult => {
  if (state.status !== 'playing') return fail('finished');

  const player = destinationOf(state.player, action);
  if (!isWalkable(board, player)) return fail('blocked');

  const step = state.step + 1;
  const value: GameState = isDangerAt(board, step, state.alerted, player)
    ? { ...state, player, step, status: 'caught', alerted: [] }
    : settleSafeTurn(board, state, player, step);
  return { ok: true, value };
};
