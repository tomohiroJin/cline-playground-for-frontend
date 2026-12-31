/**
 * マレットのひと振りの見分け
 *
 * 速く振ると、同じマレットが同じパックへ数フレーム続けて触れる。それを1回の打撃として扱う。
 */
import type { Entity, HitRecord } from './types';

/** 前に触れてからこの時間までは、同じひと振りとみなす（強打の一瞬の停止 約100ms より長くする） */
const SAME_SWING_MS = 200;
/** 同じひと振りの中で、これ以上速い打球になったら「はっきり強く当たった」とみなす（px/フレーム） */
const STRONGER_SPEED = 4;

/** 前の打撃と同じひと振りか */
export const isSameSwing = (last: HitRecord | undefined, side: HitRecord['side'], now: number): boolean =>
  last?.side === side && now - last.at < SAME_SWING_MS;

/** 前より、はっきり強い打球か（反応が頭打ちになる fullSpeed より上の差は見ない） */
export const isStrongerShot = (speed: number, previous: number, fullSpeed: number): boolean =>
  Math.min(speed, fullSpeed) - Math.min(previous, fullSpeed) >= STRONGER_SPEED;

/** マレットが、このフレームの移動で相手（target）を追い越したか */
export const hasOvertaken = (mallet: Entity, target: { x: number; y: number }, reach: number): boolean => {
  const { vx, vy } = mallet;
  const length = Math.sqrt(vx * vx + vy * vy);
  if (length === 0) return false;
  // 移動の向きに測った、移動を始めた位置から相手までの距離
  const dx = target.x - (mallet.x - vx);
  const dy = target.y - (mallet.y - vy);
  const along = (dx * vx + dy * vy) / length;
  const across = Math.abs(dx * vy - dy * vx) / length;
  return along > 0 && along < length && across < reach;
};
