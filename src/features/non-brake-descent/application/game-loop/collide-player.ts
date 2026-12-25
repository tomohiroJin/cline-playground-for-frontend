import { CONFIG } from '../../domain/config';
import { OBSTACLE_TYPE } from '../../domain/constants';
import { collisionDomain } from '../../domain/services/collision-service';
import { geometryDomain } from '../../domain/services/geometry-service';
import type { Player, Ramp, SpeedRankValue } from '../../domain/types';
import { createCollisionHandlers } from '../collision-handlers';
import type { CollisionCallbacks } from '../collision-handlers';

/** 当たり判定の前提になる、そのフレームの状況 */
export interface CollideContext {
  readonly rank: SpeedRankValue;
  readonly godMode: boolean;
  readonly frame: number;
  readonly screenWidth: number;
  /** すれ違いを数え終えた障害物。新しく数えたものをここに足す */
  readonly passedObstacles: Set<string>;
}

/** 当たりの演出と加点。跳ね返りは戻り値のプレイヤーに含める */
export type CollideCallbacks = Omit<CollisionCallbacks, 'onBounce'> & {
  readonly onNearMiss: (ox: number) => void;
  readonly onBounce: () => void;
};

/** 今いる坂の障害物との当たりを、並び順に処理する。死んだら undefined を返す */
export const collidePlayer = (
  player: Player,
  ramp: Ramp,
  context: CollideContext,
  callbacks: CollideCallbacks
): Player | undefined => {
  const { rank, godMode, frame, screenWidth, passedObstacles } = context;
  let bounced = player;
  const handlers = createCollisionHandlers(
    rank,
    {
      ...callbacks,
      onBounce: vx => {
        callbacks.onBounce();
        bounced = { ...bounced, vx };
      },
    },
    godMode
  );
  for (const obstacle of ramp.obs) {
    if (!collisionDomain.isActive(obstacle)) continue;
    // 敵は揺れて描かれるので、見えている位置で判定する
    const offset = geometryDomain.getObstacleOffset(obstacle, frame);
    const ox = geometryDomain.getObstacleX(obstacle, ramp, screenWidth) + offset.dx;
    const col =
      obstacle.t === OBSTACLE_TYPE.ENEMY_V
        ? collisionDomain.checkFlying(player.x, ox, player.jumping, player.y, offset.dy)
        : collisionDomain.check(player.x, ox, player.jumping, player.y - offset.dy);
    const obstacleId = `${player.ramp}-${obstacle.pos}`;
    if (collisionDomain.isThreat(obstacle.t, rank) && col.nearMiss && !passedObstacles.has(obstacleId)) {
      passedObstacles.add(obstacleId);
      callbacks.onNearMiss(ox);
    }
    const result = handlers[obstacle.t]?.(col, obstacle, ox, player.x);
    if (result === true) return undefined;
    if (result === 'slow') return { ...player, vx: -player.vx * CONFIG.combat.bounceMultiplier };
  }
  return bounced;
};
