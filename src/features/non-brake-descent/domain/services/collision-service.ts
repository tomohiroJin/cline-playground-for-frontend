import { CONFIG } from '../config';
import { OBSTACLE_TYPE } from '../constants';
import { CollisionCheckResult, Obstacle } from '../types';

/** 危険な障害物タイプの一覧 */
const DANGEROUS_TYPES: Obstacle['t'][] = [
  OBSTACLE_TYPE.HOLE_S,
  OBSTACLE_TYPE.HOLE_L,
  OBSTACLE_TYPE.ROCK,
  OBSTACLE_TYPE.ENEMY,
  OBSTACLE_TYPE.ENEMY_V,
];

/** 衝突判定ドメインサービス */
export const collisionDomain = {
  /** プレイヤーと障害物の衝突判定を行う */
  check: (px: number, ox: number, jumping: boolean, jumpY: number): CollisionCheckResult => {
    const dist = Math.abs(px - ox);
    const {
      groundThreshold: gt,
      airThreshold: at,
      airYThreshold: ayt,
      nearMissThreshold: nmt,
    } = CONFIG.collision;
    const ground = dist < gt && !jumping;
    const air = dist < at && jumping && jumpY > ayt;
    const nearMiss = dist < nmt && dist >= gt && !jumping;
    return { ground, air, hit: ground || air, nearMiss, dist };
  },
  /** 障害物が危険かどうか判定する */
  isDangerous: (t: Obstacle['t']): boolean => DANGEROUS_TYPES.includes(t),
  /** 障害物がアクティブ（取得済み・倒された以外）かどうか判定する */
  isActive: (obs: Obstacle): boolean => obs.t !== OBSTACLE_TYPE.TAKEN && obs.t !== OBSTACLE_TYPE.DEAD,
} as const;
