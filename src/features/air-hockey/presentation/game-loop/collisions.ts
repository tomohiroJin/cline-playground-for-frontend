/**
 * パックとアイテムが、マレットと障害物に当たったときの処理
 */
import { magnitude } from '../../../../shared/utils/math-utils';
import { getMalletScale } from '../../domain/comeback';
import { getObstacleRadius } from '../../domain/obstacles';
import { getAllMallets } from '../../domain/pair-match-logic';
import { addObstacleParticles } from '../../domain/particles';
import { aimShot, limitSpeed, physics, quickReject } from '../../domain/physics';
import type { GameState, Item, Puck } from '../../domain/types';
import type { GameLoopContext } from './context';
import { registerHit } from './hit';

/** 衝突判定を早めに打ち切るときの余裕（1フレームの移動分） */
const QUICK_REJECT_MARGIN = 2;
const collideWithMallets = <T extends Puck | Item>(
  loop: GameLoopContext, game: GameState, target: T, radius: number, now: number
): T => {
  const { consts, refs, sound, shotStyles } = loop;
  let obj = target;
  for (const entry of getAllMallets(game)) {
    const { mallet, isPlayer, side } = entry;
    const effect = game.effects[side];
    if (!effect) continue;
    const malletRadius = consts.SIZES.MALLET * getMalletScale(effect, isPlayer, refs.scoreRef.current, now, consts);
    if (quickReject(obj, mallet, radius + malletRadius + QUICK_REJECT_MARGIN)) continue;

    const collision = physics.detectCollision(obj.x, obj.y, radius, mallet.x, mallet.y, malletRadius);
    if (!collision) continue;
    const speed = magnitude(mallet.vx, mallet.vy);
    const power = Math.min(consts.PHYSICS.MAX_POWER, 5 + speed * 1.2);
    obj = limitSpeed(
      physics.resolveCollision(obj, collision, power, mallet.vx, mallet.vy, 0.4), consts.PHYSICS.MAX_SHOT_SPEED
    );

    if (!isPuck(obj)) {
      sound.hit(speed);
      continue;
    }
    const { nx, ny } = aimShot(obj.vx, obj.vy, shotStyles[side]);
    obj.vx = nx;
    obj.vy = ny;
    registerHit(loop, game, obj, entry, now);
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
