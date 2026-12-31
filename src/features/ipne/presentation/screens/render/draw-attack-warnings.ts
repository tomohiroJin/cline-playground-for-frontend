/**
 * 敵の攻撃の予告
 *
 * 構えている敵の攻撃が届くマスを、床に赤く示す。時間が迫るほど濃くする。
 */
import { getAttackWindupMs, isWindingUp } from '../../../domain/policies/enemy-ai/attack-state';
import { getReachTiles } from '../../../domain/policies/enemy-ai/attack-reach';
import type { Position } from '../../../domain/types/world';
import type { FrameContext } from './render-context';

const MIN_ALPHA = 0.22;
const MAX_ALPHA = 0.5;

type Edge = { dx: number; dy: number; line: (size: number) => [Position, Position] };

const EDGES: readonly Edge[] = [
  { dx: 0, dy: -1, line: size => [{ x: 0, y: 0 }, { x: size, y: 0 }] },
  { dx: 0, dy: 1, line: size => [{ x: 0, y: size }, { x: size, y: size }] },
  { dx: -1, dy: 0, line: size => [{ x: 0, y: 0 }, { x: 0, y: size }] },
  { dx: 1, dy: 0, line: size => [{ x: size, y: 0 }, { x: size, y: size }] },
];

const toKey = (x: number, y: number): string => `${x},${y}`;

/** 予告するマスと濃さ（重なるマスは、迫っているほうに合わせる） */
export const getWarningTiles = (
  { enemies, map, walls, now }: Pick<FrameContext, 'enemies' | 'map' | 'walls' | 'now'>
): Map<string, Position & { alpha: number }> => {
  const tiles = new Map<string, Position & { alpha: number }>();
  for (const enemy of enemies) {
    if (!isWindingUp(enemy) || enemy.attackWindupUntil === undefined) continue;
    const rest = (enemy.attackWindupUntil - now) / getAttackWindupMs(enemy.type);
    const alpha = MIN_ALPHA + (MAX_ALPHA - MIN_ALPHA) * Math.max(0, Math.min(1, 1 - rest));
    for (const { x, y } of getReachTiles(enemy, map, walls)) {
      const key = toKey(x, y);
      if ((tiles.get(key)?.alpha ?? 0) < alpha) tiles.set(key, { x, y, alpha });
    }
  }
  return tiles;
};

export function drawAttackWarnings(frame: FrameContext): void {
  const { ctx, tileSize, toScreenPosition } = frame;
  const tiles = getWarningTiles(frame);
  if (tiles.size === 0) return;

  ctx.save();
  ctx.strokeStyle = 'rgba(254, 202, 202, 0.9)';
  ctx.lineWidth = Math.max(2, tileSize / 20);
  for (const { x, y, alpha } of tiles.values()) {
    const center = toScreenPosition({ x, y });
    const left = center.x - tileSize / 2;
    const top = center.y - tileSize / 2;
    ctx.fillStyle = `rgba(220, 38, 38, ${alpha})`;
    ctx.fillRect(left, top, tileSize, tileSize);
    // 安全なマスとの境目だけに線を引く
    for (const { dx, dy, line } of EDGES) {
      if (tiles.has(toKey(x + dx, y + dy))) continue;
      const [from, to] = line(tileSize);
      ctx.beginPath();
      ctx.moveTo(left + from.x, top + from.y);
      ctx.lineTo(left + to.x, top + to.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}
