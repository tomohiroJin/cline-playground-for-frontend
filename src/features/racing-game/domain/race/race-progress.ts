// レース中の進み具合と、2台の差（純粋関数）
//
// Player.progress は区間の番号までしか持たず、同じ区間にいる2台の前後が分からない。
// 順位と差には、区間の途中まで含めたこちらの値を使う。

import type { Player } from '../player/types';
import type { Point } from '../shared/types';
import { clamp } from '../shared/math-utils';
import type { TrackInfo } from '../track/types';

/** 2つ目のチェックポイントを通ったことを表すビット */
const SECOND_CHECKPOINT = 0b10;

/** 走り出してからの進み具合。1周で、コースの区間の数だけ増える */
export const getRaceProgress = (
  player: Pick<Player, 'lap' | 'checkpointFlags'>,
  { seg, pt }: Pick<TrackInfo, 'seg' | 'pt'>,
  points: readonly Point[],
): number => {
  const from = points[seg];
  const to = points[(seg + 1) % points.length];
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const within = length > 0 ? clamp(Math.hypot(pt.x - from.x, pt.y - from.y) / length, 0, 1) : 0;
  // 周の始めにスタートラインの手前にいる時、終わりぎわの区間として数えない
  const isBeforeStart = seg >= points.length / 2 && (player.checkpointFlags & SECOND_CHECKPOINT) === 0;
  return (player.lap - 1) * points.length + seg + within - (isBeforeStart ? points.length : 0);
};

/** ある時刻の進み具合 */
export interface ProgressSample {
  readonly progress: number;
  readonly timeMs: number;
}

/** 前の車が progress の所を最後に通ってから、now までにたった時間（ms） */
export const measureGap = (
  leaderSamples: readonly ProgressSample[], progress: number, now: number,
): number => {
  const passed = leaderSamples.findLast(sample => sample.progress <= progress) ?? leaderSamples[0];
  return passed ? Math.max(0, now - passed.timeMs) : 0;
};
