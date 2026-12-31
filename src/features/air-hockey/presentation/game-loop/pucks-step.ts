/**
 * パックの移動・衝突・ゴールの判定
 */
import { magnitude, randomRange } from '../../../../shared/utils/math-utils';
import { getMalletScale } from '../../domain/comeback';
import { entityFactory, resolveMalletPuckOverlap } from '../../domain/entities';
import { getAllMallets } from '../../domain/pair-match-logic';
import { addShieldParticles } from '../../domain/particles';
import { limitSpeed, physics } from '../../domain/physics';
import {
  advancePuck,
  consumeShield,
  countDownInvisible,
  escapeToCenter,
  pullByMagnets,
  releaseFromWall,
  separateMergedPucks,
} from '../../domain/puck-motion';
import { hasOvertaken, isSameSwing } from '../../domain/swing';
import type { GameState, Puck } from '../../domain/types';
import { processCollisions } from './collisions';
import type { GameLoopContext } from './context';
import { registerHit } from './hit';

/** この回数だけ低速のフレームが続いたら、止まったとみなす（約0.5秒） */
const PUCK_STUCK_THRESHOLD = 30;

/** このフレームのゴール */
export type GoalResult = {
  /** 点を取られた側 */
  scored: 'player' | 'cpu';
  /** スローモーションの間に描くパック（先頭がゴールに入ったパック） */
  pucks: Puck[];
};

/** マレットの移動で食い込んだパックを、衝突の処理の前に弾き出す（振って当てた打撃になる） */
export const pushOutOverlaps = (loop: GameLoopContext, game: GameState, now: number): void => {
  const { consts, refs, shotStyles } = loop;
  const puckRadius = consts.SIZES.PUCK;
  for (const entry of getAllMallets(game)) {
    const { mallet, side, isPlayer } = entry;
    const effect = game.effects[side];
    if (!effect) continue;
    const radius = consts.SIZES.MALLET * getMalletScale(effect, isPlayer, refs.scoreRef.current, now, consts);
    // 強打で一瞬止まる間も手は進むので、同じひと振りで打ったパックを追い越したら、前へ戻す
    const isOvertaken = (puck: Puck) =>
      isSameSwing(puck.lastHit, side, now) && hasOvertaken(mallet, puck, radius + puckRadius);
    const struck = resolveMalletPuckOverlap(
      mallet, game.pucks, radius, puckRadius, consts.PHYSICS.MAX_POWER, shotStyles[side], isOvertaken
    );
    for (const puck of struck) {
      Object.assign(puck, limitSpeed(puck, consts.PHYSICS.MAX_SHOT_SPEED));
      registerHit(loop, game, puck, entry, now);
    }
  }
  separateMergedPucks(game.pucks, consts);
};

/** 低速が続いたパックを、中央へ向けて動かす */
const rescueStuckPuck = ({ consts, puckStuckCounters }: GameLoopContext, puck: Puck, index: number, speed: number): void => {
  if (speed >= consts.PHYSICS.MIN_SPEED * 0.5) {
    puckStuckCounters[index] = 0;
    return;
  }
  puckStuckCounters[index] = (puckStuckCounters[index] ?? 0) + 1;
  if (puckStuckCounters[index] >= PUCK_STUCK_THRESHOLD) {
    escapeToCenter(puck, consts);
    puckStuckCounters[index] = 0;
  }
};

/** マレットと壁の間に挟まれたパックを、すき間から逃がす */
const releasePinnedPuck = (
  { consts, refs }: GameLoopContext, game: GameState, puck: Puck, isGoalMouth: boolean, now: number
): void => {
  for (const { mallet, side, isPlayer } of getAllMallets(game)) {
    const effect = game.effects[side];
    if (!effect) continue;
    const radius = consts.SIZES.MALLET * getMalletScale(effect, isPlayer, refs.scoreRef.current, now, consts);
    releaseFromWall(puck, mallet, radius, isGoalMouth, consts);
  }
};

/** ゴールに入った側を返す。シールドがあれば防いで跳ね返す */
const judgeGoal = (loop: GameLoopContext, game: GameState, puck: Puck): 'player' | 'cpu' | null => {
  const { consts, sound, particles, isInGoal } = loop;
  const { HEIGHT: H } = consts.CANVAS;
  const side = puck.y < 5 ? 'cpu' : puck.y > H - 5 ? 'player' : null;
  if (!side || !isInGoal[side](puck.x)) return null;
  if (!consumeShield(game.effects, side)) return side;

  const direction = side === 'cpu' ? 1 : -1;
  puck.vy = direction * Math.abs(puck.vy) * 0.8;
  puck.y = side === 'cpu' ? 15 : H - 15;
  addShieldParticles(
    Math.random, game.particles, particles.shield, { x: puck.x, y: side === 'cpu' ? 8 : H - 8 }, direction
  );
  sound.wall();
  return null;
};

/** パックを1フレーム分動かし、ゴールに入ったら結果を返す */
export const updatePucks = (loop: GameLoopContext, game: GameState, now: number): GoalResult | null => {
  const { consts, refs, sound, isInGoal } = loop;
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const radius = consts.SIZES.PUCK;
  let scored: 'player' | 'cpu' | null = null;
  let scoredIndex = -1;

  for (let i = 0; i < game.pucks.length; i++) {
    let puck = game.pucks[i];
    advancePuck(puck, game.effects, now, consts);
    pullByMagnets(puck, game, now);
    countDownInvisible(puck);
    const isInNearGoal = isInGoal[puck.y < H / 2 ? 'cpu' : 'player'];
    puck = physics.applyWallBounce(puck, radius, isInNearGoal, sound.wall, consts);
    puck = processCollisions(loop, game, puck, radius, now);
    releasePinnedPuck(loop, game, puck, isInNearGoal(puck.x), now);
    puck = physics.applyFriction(puck, consts);
    game.pucks[i] = puck;

    const speed = magnitude(puck.vx, puck.vy);
    refs.statsRef.current.maxPuckSpeed = Math.max(refs.statsRef.current.maxPuckSpeed, speed);
    rescueStuckPuck(loop, puck, i, speed);

    // 1フレームに数えるゴールは1つだけ
    if (scored === null) {
      scored = judgeGoal(loop, game, puck);
      if (scored) scoredIndex = i;
    }
  }

  // 壁との間に挟まれて、同じ位置から抜けたパックも離す
  separateMergedPucks(game.pucks, consts);

  let result: GoalResult | null = null;
  if (scored) {
    const [scoredPuck] = game.pucks.splice(scoredIndex, 1);
    result = { scored, pucks: [scoredPuck, ...game.pucks] };
  }
  // パックが無くなったら、中央から点を取られた側へ向けて出す
  if (game.pucks.length === 0) {
    game.pucks.push(entityFactory.createPuck(W / 2, H / 2, randomRange(-0.5, 0.5), scored === 'cpu' ? -1.5 : 1.5));
  }
  return result;
};
