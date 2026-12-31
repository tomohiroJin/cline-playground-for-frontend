/**
 * マレットがパックを打ったときの反応（音・火花・一瞬の停止・振動・打数・Hide）
 *
 * パックがマレットに当たったときも、マレットを振ってパックに当てたときも、ここを通す。
 */
import { magnitude } from '../../../../shared/utils/math-utils';
import { computeImpact } from '../../domain/impact';
import type { MalletEntry } from '../../domain/pair-match-logic';
import { addHitSparks } from '../../domain/particles';
import { isSameSwing, isStrongerShot } from '../../domain/swing';
import type { GameState, MatchStats, Puck } from '../../domain/types';
import { vibrate } from '../../infrastructure/device/haptics';
import type { GameLoopContext } from './context';
import { triggerShake } from './shake';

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
const playHitFeedback = ({ config, refs, hitStop }: GameLoopContext, game: GameState, puck: Puck, speed: number): void => {
  const impact = config.reducedMotion ? null : computeImpact(speed);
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

/** 打ったパックを隠す（Hide の残り回数を1つ使う） */
const hidePuck = (game: GameState, puck: Puck, side: MalletEntry['side']): void => {
  const effect = game.effects[side];
  if (!effect || effect.invisible <= 0) return;
  puck.visible = false;
  puck.invisibleCount = 25;
  effect.invisible--;
};

/**
 * 打った結果の速さになったパックに、打撃の反応を付ける
 *
 * 振り抜く間は、同じマレットが同じパックへ続けて触れる。打数と Hide はひと振りにつき1回とし、
 * 音と火花は、触れ始めよりはっきり強く当たったときだけもう一度出す。
 */
export const registerHit = (
  loop: GameLoopContext, game: GameState, puck: Puck, { mallet, side, isPlayer }: MalletEntry, now: number
): void => {
  const { consts, refs, sound } = loop;
  const speed = magnitude(puck.vx, puck.vy);
  const previous = isSameSwing(puck.lastHit, side, now) ? puck.lastHit : undefined;
  const hasFeedback = !previous || isStrongerShot(speed, previous.speed, consts.PHYSICS.MAX_POWER);
  puck.lastHit = { side, at: now, speed: Math.max(speed, previous?.speed ?? 0) };

  if (!previous) {
    hidePuck(game, puck, side);
    recordHit(refs.statsRef.current, isPlayer, puck.y, consts.CANVAS.HEIGHT);
  }
  if (hasFeedback) {
    sound.hit(magnitude(mallet.vx, mallet.vy));
    playHitFeedback(loop, game, puck, speed);
  }
};
