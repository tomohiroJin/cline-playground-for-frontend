/**
 * パックの動き（速度ゾーン・磁力・止まったときの脱出・シールド）
 */
import type { GameConstants } from './constants';
import { isEffectActive } from './items';
import { getAllMallets } from './pair-match-logic';
import type { GameEffects, GameState, Puck, Vector } from './types';

/** 位置の差がこれより小さく、向きもほぼ同じ2つのパックは、重なったとみなす（px） */
const MERGED_DISTANCE = 1;
/** 向きがほぼ同じとみなす、向きの差の余弦（約8度以内） */
const MERGED_DIRECTION_COS = 0.99;
/** 重なったパックを離すときに曲げる角度（約20度） */
const SEPARATION_ANGLE = 0.35;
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

/** 壁に沿って、マレットに触れない所まで動いた位置（反対の壁を越えるなら、逆の向きへ逃がす） */
const slideAlongWall = (position: number, center: number, offset: number, min: number, max: number): number => {
  const direction = position >= center ? 1 : -1;
  const slid = center + direction * offset;
  return slid < min || slid > max ? center - direction * offset : slid;
};

/**
 * マレットと壁の間に挟まれて外へ押し出されたパックを、壁に沿ってすき間から逃がす
 *
 * 挟まれたままだと、壁の内側へ戻す処理とマレットの押し出しが毎フレーム打ち消し合い、
 * パックがフィールドの外に残り続ける。
 */
export const releaseFromWall = (
  puck: Puck,
  mallet: Vector,
  malletRadius: number,
  isGoalMouth: boolean,
  consts: GameConstants
): void => {
  const margin = consts.SIZES.PUCK + 5;
  const maxX = consts.CANVAS.WIDTH - margin;
  const maxY = consts.CANVAS.HEIGHT - margin;
  const x = Math.max(margin, Math.min(maxX, puck.x));
  const y = isGoalMouth ? puck.y : Math.max(margin, Math.min(maxY, puck.y));
  if (x === puck.x && y === puck.y) return;

  const reach = malletRadius + consts.SIZES.PUCK;
  const dx = x - mallet.x;
  const dy = y - mallet.y;
  // 壁の内側へ戻せばマレットから離れるなら、挟まれてはいない（次のフレームで壁に跳ね返る）
  if (dx * dx + dy * dy >= reach * reach) return;

  const speed = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy);
  const gap = reach + 1;
  if (x !== puck.x) {
    puck.x = x;
    puck.y = slideAlongWall(y, mallet.y, Math.sqrt(gap * gap - dx * dx), margin, maxY);
    puck.vx = 0;
    puck.vy = Math.sign(puck.y - mallet.y) * speed;
  } else {
    puck.x = slideAlongWall(x, mallet.x, Math.sqrt(gap * gap - dy * dy), margin, maxX);
    puck.y = y;
    puck.vx = Math.sign(puck.x - mallet.x) * speed;
    puck.vy = 0;
  }
};

/**
 * 同じ位置で同じ向きに動くパックを、別々の向きへ離す
 *
 * 1つのマレットが複数のパックを同時に押し出すと、どれも同じ位置から同じ向きへ飛ぶ。
 * パック同士は当たらないため、そのままだと重なったまま動き、1回のゴールが続けて得点になる。
 */
export const separateMergedPucks = (pucks: Puck[], consts: GameConstants): void => {
  for (let j = 1; j < pucks.length; j++) {
    const b = pucks[j];
    // 壁へ押し付けないよう、フィールドの中央に近づく向きへ曲げる（3つ以上でも、曲げる向きは途中で変えない）
    const toCenter = b.vx * (consts.CANVAS.HEIGHT / 2 - b.y) - b.vy * (consts.CANVAS.WIDTH / 2 - b.x);
    const turn = toCenter >= 0 ? SEPARATION_ANGLE : -SEPARATION_ANGLE;
    for (let i = 0; i < j; i++) {
      const a = pucks[i];
      const isSamePlace = Math.abs(a.x - b.x) < MERGED_DISTANCE && Math.abs(a.y - b.y) < MERGED_DISTANCE;
      if (!isSamePlace) continue;
      const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      const speedA = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
      // すれ違うだけのパックは向きが違うので、そのまま通す
      if (a.vx * b.vx + a.vy * b.vy < speed * speedA * MERGED_DIRECTION_COS) continue;

      // すぐに離れて見えるよう、曲げた向きへ少し先に進めておく
      const angle = Math.atan2(b.vy, b.vx) + turn;
      b.vx = Math.cos(angle) * speed;
      b.vy = Math.sin(angle) * speed;
      b.x += Math.cos(angle) * consts.SIZES.PUCK;
      b.y += Math.sin(angle) * consts.SIZES.PUCK;
    }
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
