/**
 * パックの動き（速度ゾーン・磁力・止まったときの脱出・シールド）
 */
import type { GameConstants } from './constants';
import { isEffectActive } from './items';
import { getAllMallets } from './pair-match-logic';
import type { GameEffects, GameState, Puck } from './types';

/** 残す軌跡の長さ */
const TRAIL_LENGTH = 16;
/** 磁力の届く距離（px） */
const MAGNET_RANGE = 150;

/** 効果とルールに応じた、このフレームの速さの倍率 */
const getSpeedMultiplier = (puck: Puck, effects: GameEffects, now: number, consts: GameConstants): number => {
  const halfH = consts.CANVAS.HEIGHT / 2;
  let multiplier = 1;
  if (isEffectActive(effects.player.speed, now)) multiplier = puck.y > halfH ? 0.5 : 1.5;
  if (isEffectActive(effects.cpu.speed, now)) multiplier = puck.y < halfH ? 0.5 : 1.5;
  return multiplier * consts.RULES.PUCK_SPEED;
};

/** 軌跡を残して、パックを1フレーム分進める */
export const advancePuck = (puck: Puck, effects: GameEffects, now: number, consts: GameConstants): void => {
  const multiplier = getSpeedMultiplier(puck, effects, now, consts);
  if (!puck.trail) puck.trail = [];
  puck.trail.push({ x: puck.x, y: puck.y });
  if (puck.trail.length > TRAIL_LENGTH) puck.trail.shift();
  puck.x += puck.vx * multiplier;
  puck.y += puck.vy * multiplier;
};

/** Magnet の効いているマレットへ、パックを引き寄せる */
export const pullByMagnets = (puck: Puck, game: GameState, now: number): void => {
  for (const { mallet, side } of getAllMallets(game)) {
    const effect = game.effects[side];
    if (!effect || !isEffectActive(effect.magnet, now)) continue;
    const dx = mallet.x - puck.x;
    const dy = mallet.y - puck.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 0 && dist < MAGNET_RANGE) {
      const force = 0.3 / Math.max(dist / 50, 1);
      puck.vx += (dx / dist) * force;
      puck.vy += (dy / dist) * force;
    }
  }
};

/** Hide で見えなくなったパックを、時間がたったら見せる */
export const countDownInvisible = (puck: Puck): void => {
  if (puck.visible) return;
  puck.invisibleCount--;
  if (puck.invisibleCount <= 0) puck.visible = true;
};

/** 止まったパックを、フィールドの中央へ向けて動かす */
export const escapeToCenter = (puck: Puck, consts: GameConstants): void => {
  const dx = consts.CANVAS.WIDTH / 2 - puck.x;
  const dy = consts.CANVAS.HEIGHT / 2 - puck.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const escapeSpeed = consts.PHYSICS.MIN_SPEED * 2;
  if (dist > 1) {
    puck.vx = (dx / dist) * escapeSpeed;
    puck.vy = (dy / dist) * escapeSpeed;
  } else {
    puck.vx = escapeSpeed;
    puck.vy = 0;
  }
};

/** 点を取られる側のシールドを1枚使う（2v2 では enemy / ally の分を先に使う）。無ければ false */
export const consumeShield = (effects: GameEffects, side: 'player' | 'cpu'): boolean => {
  const mate = side === 'cpu' ? effects.enemy : effects.ally;
  if (mate?.shield) {
    mate.shield = false;
    return true;
  }
  if (effects[side].shield) {
    effects[side].shield = false;
    return true;
  }
  return false;
};
