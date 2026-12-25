/**
 * 壊せる障害物の状態
 */
import type { Obstacle, ObstacleState } from './types';

/** 当たり判定の半径（傷つくほど小さくなる。壊せない障害物は元の大きさ） */
export const getObstacleRadius = (obstacle: Obstacle, state: ObstacleState | undefined): number => {
  const hpRatio = state ? state.hp / state.maxHp : 1;
  return obstacle.r * (0.5 + 0.5 * hpRatio);
};

/** 壊れてから時間がたった障害物を元に戻す */
export const respawnObstacles = (states: ObstacleState[], now: number, respawnMs: number): void => {
  for (const state of states) {
    if (state.destroyed && now - state.destroyedAt >= respawnMs) {
      state.destroyed = false;
      state.hp = state.maxHp;
      state.destroyedAt = 0;
    }
  }
};
