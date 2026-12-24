/**
 * 衝突時の処理
 *
 * 障害物の種類と速度ランクから結果（死亡・減速・取得）を決め、演出や加点はコールバックで呼び出し側に伝える。
 */
import { Config } from '../domain/config';
import { ObstacleType, SpeedRank } from '../domain/constants';
import type { CollisionDomain } from '../domain/services/collision-service';
import type { DeathState, EffectState, Ramp } from '../domain/types';

type CollisionHandlerResult = boolean | 'slow';

type CollisionCallbacks = {
  onDie: (type: DeathState['type']) => void;
  onScore: (ox: number) => void;
  onEffect: (type: EffectState['type']) => void;
  onEnemyKill: (ox: number) => void;
  onBounce: (vx: number) => void;
};

/** 障害物の種類ごとの衝突ハンドラを生成する（取得・撃破した障害物は種類を書き換える） */
export const createCollisionHandlers = (
  rank: typeof SpeedRank[keyof typeof SpeedRank],
  cb: CollisionCallbacks,
  godMode: boolean
): Partial<
  Record<
    (typeof ObstacleType)[keyof typeof ObstacleType],
    (col: ReturnType<typeof CollisionDomain.check>, obs: Ramp['obs'][number], ox: number, px: number) => CollisionHandlerResult
  >
> => {
  const { onDie, onScore, onEffect, onEnemyKill, onBounce } = cb;
  const die = godMode ? (() => {}) : onDie;
  const bounce = godMode ? (() => {}) : onBounce;
  const handleEnemy = (col: ReturnType<typeof CollisionDomain.check>, obs: Ramp['obs'][number], ox: number, px: number) => {
    if (!col.hit) return false;
    if (rank === SpeedRank.HIGH) {
      die('enemy');
      return true;
    }
    if (rank === SpeedRank.MID) {
      obs.t = ObstacleType.DEAD;
      onEnemyKill(ox);
      return 'slow';
    }
    bounce(px < ox ? -Config.combat.bounceSpeed : Config.combat.bounceSpeed);
    return false;
  };
  return {
    [ObstacleType.HOLE_S]: col => (col.ground && rank === SpeedRank.LOW ? (die('fall'), true) : false),
    [ObstacleType.HOLE_L]: col => (col.ground ? (die('fall'), true) : false),
    [ObstacleType.ROCK]: col => (col.hit ? (die('rock'), true) : false),
    [ObstacleType.ENEMY]: handleEnemy,
    [ObstacleType.ENEMY_V]: handleEnemy,
    [ObstacleType.SCORE]: (col, obs, ox) => (col.hit ? ((obs.t = ObstacleType.TAKEN), onScore(ox), false) : false),
    [ObstacleType.REVERSE]: (col, obs) => (col.hit ? ((obs.t = ObstacleType.TAKEN), onEffect('reverse'), false) : false),
    [ObstacleType.FORCE_JUMP]: (col, obs) => (col.hit ? ((obs.t = ObstacleType.TAKEN), onEffect('forceJ'), false) : false),
  };
};
