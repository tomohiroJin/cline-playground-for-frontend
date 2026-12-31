import { CONFIG } from '../config';
import { OBSTACLE_TYPE, SPEED_RANK } from '../constants';
import { CollisionCheckResult, Obstacle, SpeedRankValue } from '../types';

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
  /**
   * 飛ぶ敵との衝突判定を行う（enemyY は坂の表面から見た敵の下端。上が負）。
   * 跳んで頭が敵の下端より上に出ると当たり、地上にいれば下をくぐれる
   */
  checkFlying: (px: number, ox: number, jumping: boolean, jumpY: number, enemyY: number): CollisionCheckResult => {
    const { airThreshold, nearMissThreshold } = CONFIG.collision;
    const dist = Math.abs(px - ox);
    const isAtEnemyHeight = jumping && jumpY - CONFIG.player.height < enemyY;
    const air = isAtEnemyHeight && dist < airThreshold;
    const nearMiss = isAtEnemyHeight && dist >= airThreshold && dist < nearMissThreshold;
    return { ground: false, air, hit: air, nearMiss, dist };
  },
  /** その速度ランクで触れると損をする障害物か（ニアミスの対象） */
  isThreat: (t: Obstacle['t'], rank: SpeedRankValue): boolean => {
    if (t === OBSTACLE_TYPE.HOLE_S) return rank === SPEED_RANK.LOW;
    if (t === OBSTACLE_TYPE.ENEMY || t === OBSTACLE_TYPE.ENEMY_V) return rank !== SPEED_RANK.MID;
    return collisionDomain.isDangerous(t);
  },
  /** 障害物に触れたか（穴は、上を跳んでいる間は触れない） */
  touches: (t: Obstacle['t'], { ground, hit }: CollisionCheckResult): boolean =>
    t === OBSTACLE_TYPE.HOLE_S || t === OBSTACLE_TYPE.HOLE_L ? ground : hit,
  /** 障害物が危険かどうか判定する */
  isDangerous: (t: Obstacle['t']): boolean => DANGEROUS_TYPES.includes(t),
  /** 障害物がアクティブ（取得済み・倒された以外）かどうか判定する */
  isActive: (obs: Obstacle): boolean => obs.t !== OBSTACLE_TYPE.TAKEN && obs.t !== OBSTACLE_TYPE.DEAD,
} as const;
