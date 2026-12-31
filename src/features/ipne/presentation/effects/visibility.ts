/**
 * 灯りの届く範囲（純粋関数）
 *
 * 自分の位置から全方向へ線を伸ばし、壁に当たった所を結んだ多角形を返す。遊びの判定には使わない。
 */
import type { GameMap, Position } from '../../domain/types/world';
import { TileType } from '../../domain/types/world';

const RAY_COUNT = 240;
/** 壁の面が照らされるよう、当たった所から先へ伸ばす長さ（マス） */
const WALL_DEPTH = 0.95;

/** 線が壁に当たるまでの距離（格子を1マスずつたどる） */
const castRay = (
  isOpaque: (x: number, y: number) => boolean, origin: Position, dx: number, dy: number, radius: number
): number => {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const deltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
  const deltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
  let nextX = dx === 0 ? Infinity : (dx > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let nextY = dy === 0 ? Infinity : (dy > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  for (;;) {
    const distance = Math.min(nextX, nextY);
    if (distance >= radius) return radius;
    if (nextX < nextY) {
      x += stepX;
      nextX += deltaX;
    } else {
      y += stepY;
      nextY += deltaY;
    }
    if (isOpaque(x, y)) return Math.min(radius, distance + WALL_DEPTH);
  }
};

/**
 * @param origin マスの中心を整数+0.5 とする座標
 * @param openTiles 壁だが光を通すマス（壊した壁。"x,y"）
 */
export const computeVisibilityPolygon = (
  map: GameMap, origin: Position, radius: number, openTiles: ReadonlySet<string> = new Set()
): Position[] => {
  const isOpaque = (x: number, y: number): boolean => {
    const tile = map[y]?.[x];
    if (tile === undefined) return true;
    return tile === TileType.WALL && !openTiles.has(`${x},${y}`);
  };
  return Array.from({ length: RAY_COUNT }, (_, index) => {
    const angle = (index / RAY_COUNT) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const distance = castRay(isOpaque, origin, dx, dy, radius);
    return { x: origin.x + dx * distance, y: origin.y + dy * distance };
  });
};
