/**
 * 衝突時の処理
 *
 * 障害物の種類と速度ランクから結果（死亡・減速・取得）を決め、演出や加点はコールバックで呼び出し側に伝える。
 */
import { CONFIG } from '../domain/config';
import { OBSTACLE_TYPE, SPEED_RANK } from '../domain/constants';
import type { collisionDomain } from '../domain/services/collision-service';
import type { DeathState, EffectState, Ramp } from '../domain/types';

type CollisionHandlerResult = boolean | 'slow';

export type CollisionCallbacks = {
  onDie: (type: DeathState['type']) => void;
  onScore: (ox: number) => void;
  onEffect: (type: EffectState['type']) => void;
  onEnemyKill: (ox: number) => void;
  onBounce: (vx: number) => void;
};

/** 障害物の種類ごとの衝突ハンドラを生成する（取得・撃破した障害物は種類を書き換える） */
export const createCollisionHandlers = (
  rank: typeof SPEED_RANK[keyof typeof SPEED_RANK],
  cb: CollisionCallbacks,
  godMode: boolean
): Partial<
  Record<
    (typeof OBSTACLE_TYPE)[keyof typeof OBSTACLE_TYPE],
    (col: ReturnType<typeof collisionDomain.check>, obs: Ramp['obs'][number], ox: number, px: number) => CollisionHandlerResult
  >
> => {
  const { onDie, onScore, onEffect, onEnemyKill, onBounce } = cb;
  const die = godMode ? (() => {}) : onDie;
  const bounce = godMode ? (() => {}) : onBounce;
  const handleEnemy = (col: ReturnType<typeof collisionDomain.check>, obs: Ramp['obs'][number], ox: number, px: number) => {
    if (!col.hit) return false;
    if (rank === SPEED_RANK.HIGH) {
      die('enemy');
      return true;
    }
    if (rank === SPEED_RANK.MID) {
      obs.t = OBSTACLE_TYPE.DEAD;
      onEnemyKill(ox);
      return 'slow';
    }
    bounce(px < ox ? -CONFIG.combat.bounceSpeed : CONFIG.combat.bounceSpeed);
    return false;
  };
  return {
    [OBSTACLE_TYPE.HOLE_S]: col => (col.ground && rank === SPEED_RANK.LOW ? (die('fall'), true) : false),
    [OBSTACLE_TYPE.HOLE_L]: col => (col.ground ? (die('fall'), true) : false),
    [OBSTACLE_TYPE.ROCK]: col => (col.hit ? (die('rock'), true) : false),
    [OBSTACLE_TYPE.ENEMY]: handleEnemy,
    [OBSTACLE_TYPE.ENEMY_V]: handleEnemy,
    [OBSTACLE_TYPE.SCORE]: (col, obs, ox) => (col.hit ? ((obs.t = OBSTACLE_TYPE.TAKEN), onScore(ox), false) : false),
    [OBSTACLE_TYPE.REVERSE]: (col, obs) => (col.hit ? ((obs.t = OBSTACLE_TYPE.TAKEN), onEffect('reverse'), false) : false),
    [OBSTACLE_TYPE.FORCE_JUMP]: (col, obs) => (col.hit ? ((obs.t = OBSTACLE_TYPE.TAKEN), onEffect('forceJ'), false) : false),
  };
};
