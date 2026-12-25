// 衝突判定（純粋関数・副作用なし）

import type { Point } from '../shared/types';
import type { Player } from '../player/types';
import { cancelDrift } from '../player/drift';
import { assertPositive } from '../shared/assertions';

/** 衝突結果 */
export interface CollisionResult {
  readonly player1: Player;
  readonly player2: Player;
  readonly contactPoint: Point;
}

/** 衝突の影響。シールドがあれば1つ使って無効化し、無ければドリフトが切れる（ブーストなし） */
const applyImpact = (p: Player): Player => {
  if (p.shieldCount > 0) return { ...p, shieldCount: p.shieldCount - 1 };
  return p.drift.active ? { ...p, drift: cancelDrift(p.drift) } : p;
};

/** 2 プレイヤー間の衝突判定と解決 */
export const handleCollision = (
  p1: Player,
  p2: Player,
  collisionDist: number,
): CollisionResult | null => {
  // 事前条件
  assertPositive(collisionDist, 'collisionDist');

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= collisionDist || dist === 0) return null;

  const ov = (collisionDist - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;

  // 片方だけがシールドを持つなら、その車は動かず、相手が重なりの全部を引き受ける
  const p1Shielded = p1.shieldCount > 0;
  const p2Shielded = p2.shieldCount > 0;
  const p1Push = p1Shielded === p2Shielded ? ov : p1Shielded ? 0 : ov * 2;
  const p2Push = ov * 2 - p1Push;

  return {
    player1: { ...applyImpact(p1), x: p1.x - nx * p1Push, y: p1.y - ny * p1Push },
    player2: { ...applyImpact(p2), x: p2.x + nx * p2Push, y: p2.y + ny * p2Push },
    contactPoint: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
  };
};
