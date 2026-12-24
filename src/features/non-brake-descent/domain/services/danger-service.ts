import { OBSTACLE_TYPE } from '../constants';
import { Obstacle, RampDirection } from '../types';
import { collisionDomain } from './collision-service';
import { geometryDomain } from './geometry-service';
import { speedDomain } from './speed-service';

/** 危険度計算ドメインサービス */
export const dangerDomain = {
  /** 前方の障害物から危険度（0〜1）を計算する */
  calcLevel: (
    obs: Obstacle[],
    px: number,
    dir: RampDirection,
    speed: number,
    width: number
  ): number =>
    obs.reduce((max, obstacle) => {
      if (!collisionDomain.isActive(obstacle) || obstacle.t === OBSTACLE_TYPE.SCORE) return max;
      const ox = geometryDomain.getObstacleX(obstacle, { dir }, width);
      const dist = dir === 1 ? ox - px : px - ox;
      if (dist > 0 && dist < 100) {
        return Math.max(max, (1 - dist / 100) * speedDomain.getNormalized(speed));
      }
      return max;
    }, 0),
} as const;
