/**
 * 危険のすぐ隣で、無事に手を終えたか（童の札の縁を光らせるため。得点や判定には関わらない）。
 */
import { isDangerAt } from './danger';
import type { HourBoard } from './hour-board';
import { ORTHOGONAL_OFFSETS, addPosition } from './position';
import type { GameState } from './turn';

/** before がその手の前、after がその手のあと。見つかった手と、襟の守りが身代わりになった手は、無事に数えない */
export const isCloseCall = (board: HourBoard, before: GameState, after: GameState): boolean =>
  after.status !== 'caught' &&
  !after.guarded &&
  ORTHOGONAL_OFFSETS.some((offset) => isDangerAt(board, after.step, before.alerted, addPosition(after.player, offset)));
