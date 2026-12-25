/**
 * 1手の解決（.docs/hyakki-20261225-01/design.md「1手の解決順」のうち、最初の縦切りの分）。
 *  1. プレイヤーが上下左右に1マス動く、または待機する
 *  2. 行列が道筋を1マス進む
 *  3. 新しい配置で危険マスにいれば、見つかって終了する
 * 乱数も時刻も使わない。同じ状態と同じ手からは、いつも同じ結果になる。
 */
import { isDangerAt } from './danger';
import { isWalkable } from './boar-hour';
import type { HourBoard } from './boar-hour';
import { movePosition } from './position';
import type { Direction, Position } from './position';

export type GameStatus = 'playing' | 'survived' | 'caught';

export type GameState = {
  readonly player: Position;
  /** 済んだ手数。行列は道筋の step 番目のマスにいる */
  readonly step: number;
  readonly status: GameStatus;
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
});

const destinationOf = (player: Position, action: PlayerAction): Position =>
  action.kind === 'move' ? movePosition(player, action.direction) : player;

const judgeStatus = (board: HourBoard, player: Position, step: number): GameStatus =>
  isDangerAt(board.procession, step, player) ? 'caught' : step >= board.turnLimit ? 'survived' : 'playing';

export const resolveTurn = (board: HourBoard, state: GameState, action: PlayerAction): TurnResult => {
  if (state.status !== 'playing') return fail('finished');

  const player = destinationOf(state.player, action);
  if (!isWalkable(board, player)) return fail('blocked');

  const step = state.step + 1;
  return { ok: true, value: { player, step, status: judgeStatus(board, player, step) } };
};
