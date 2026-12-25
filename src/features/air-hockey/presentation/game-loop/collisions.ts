/**
 * パックとアイテムが、マレットと障害物に当たったときの処理
 */
import { magnitude } from '../../../../shared/utils/math-utils';
import { getMalletScale } from '../../domain/comeback';
import { computeImpact } from '../../domain/impact';
import { getObstacleRadius } from '../../domain/obstacles';
import { getAllMallets } from '../../domain/pair-match-logic';
import { addHitSparks, addObstacleParticles } from '../../domain/particles';
import { aimShot, physics, quickReject } from '../../domain/physics';
import type { GameState, Item, MatchStats, Puck } from '../../domain/types';
import { vibrate } from '../../infrastructure/device/haptics';
import type { GameLoopContext } from './context';
import { triggerShake } from './shake';

/** 衝突判定を早めに打ち切るときの余裕（1フレームの移動分） */
const QUICK_REJECT_MARGIN = 2;
/** ゴールからこの距離までで打ち返したら、セーブに数える（px） */
const SAVE_DISTANCE = 100;

const recordHit = (stats: MatchStats, isPlayerTeam: boolean, y: number, fieldHeight: number): void => {
  if (isPlayerTeam) {
    stats.playerHits++;
    if (y > fieldHeight - SAVE_DISTANCE) stats.playerSaves++;
  } else {
    stats.cpuHits++;
    if (y < SAVE_DISTANCE) stats.cpuSaves++;
  }
};

/** 打った強さに応じて、揺れ・一瞬の停止・火花・振動を返す（動きを減らす設定では何もしない） */
const playHitFeedback = ({ config, refs, hitStop }: GameLoopContext, game: GameState, puck: Puck): void => {
  const impact = config.reducedMotion ? null : computeImpact(magnitude(puck.vx, puck.vy));
  if (!impact) return;
  // 揺らすのは強打のときだけ
  if (impact.shakeIntensity > 0) {
    triggerShake(refs, impact.shakeIntensity, impact.shakeDuration);
  }
  if (impact.hitStopFrames > 0 && !hitStop.active) {
    hitStop.active = true;
    hitStop.framesRemaining = impact.hitStopFrames;
    hitStop.impactX = puck.x;
    hitStop.impactY = puck.y;
    hitStop.shockwaveRadius = 0;
    hitStop.shockwaveMaxRadius = impact.shockwaveMaxRadius;
  }
  addHitSparks(Math.random, game.particles, impact.sparkCount, puck);
  vibrate(impact.vibrationMs);
};

const collideWithMallets = <T extends Puck | Item>(
  loop: GameLoopContext, game: GameState, target: T, radius: number, now: number
): T => {
  const { consts, refs, sound, shotStyles } = loop;
  let obj = target;
  for (const { mallet, isPlayer, side } of getAllMallets(game)) {
    const effect = game.effects[side];
    if (!effect) continue;
    const malletRadius = consts.SIZES.MALLET * getMalletScale(effect, isPlayer, refs.scoreRef.current, now, consts);
    if (quickReject(obj, mallet, radius + malletRadius + QUICK_REJECT_MARGIN)) continue;

    const collision = physics.detectCollision(obj.x, obj.y, radius, mallet.x, mallet.y, malletRadius);
    if (!collision) continue;
    const speed = magnitude(mallet.vx, mallet.vy);
    const power = Math.min(consts.PHYSICS.MAX_POWER, 5 + speed * 1.2);
    obj = physics.resolveCollision(obj, collision, power, mallet.vx, mallet.vy, 0.4);

    const puck = isPuck(obj) ? obj : undefined;
    if (puck) {
      const { nx, ny } = aimShot(puck.vx, puck.vy, shotStyles[side]);
      puck.vx = nx;
      puck.vy = ny;
    }
    if (puck && effect.invisible > 0) {
      puck.visible = false;
      puck.invisibleCount = 25;
      effect.invisible--;
    }
    sound.hit(speed);
    if (puck) {
      recordHit(refs.statsRef.current, isPlayer, puck.y, consts.CANVAS.HEIGHT);
      playHitFeedback(loop, game, puck);
    }
  }
  return obj;
};

const collideWithObstacles = <T extends Puck | Item>(
  { config, sound, particles }: GameLoopContext, game: GameState, target: T, radius: number
): T => {
  const { obstacles, color } = config.field;
  let obj = target;
  for (let i = 0; i < obstacles.length; i++) {
    const obstacle = obstacles[i];
    const state = game.obstacleStates[i];
    if (state?.destroyed) continue;

    const collision = physics.detectCollision(
      obj.x, obj.y, radius, obstacle.x, obstacle.y, getObstacleRadius(obstacle, state)
    );
    if (!collision) continue;
    obj = physics.reflectOffSurface(obj, collision);
    sound.wall();

    // 障害物を傷つけるのはパックだけ
    if (!state || !isPuck(obj)) continue;
    state.hp--;
    if (state.hp <= 0) {
      state.destroyed = true;
      state.destroyedAt = Date.now();
      addObstacleParticles(Math.random, game.particles, particles.obstacle, obstacle, color);
    }
  }
  return obj;
};

const isPuck = (obj: Puck | Item): obj is Puck => 'invisibleCount' in obj;

/** マレット、障害物の順に衝突を処理し、跳ね返ったあとのパックかアイテムを返す */
export const processCollisions = <T extends Puck | Item>(
  loop: GameLoopContext, game: GameState, target: T, radius: number, now: number
): T => collideWithObstacles(loop, game, collideWithMallets(loop, game, target, radius, now), radius);
