/**
 * 幾何ユーティリティ（純粋関数）
 */
import { Direction, DirectionValue, Position } from '../types/world';

/** 2点間のマンハッタン距離（各軸の差の絶対値の和） */
export const manhattanDistance = (a: Position, b: Position): number =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const DIRECTION_STEPS: Record<DirectionValue, Position> = {
  [Direction.UP]: { x: 0, y: -1 },
  [Direction.DOWN]: { x: 0, y: 1 },
  [Direction.LEFT]: { x: -1, y: 0 },
  [Direction.RIGHT]: { x: 1, y: 0 },
};

/** その向きに1マス進む差分 */
export const getDirectionStep = (direction: DirectionValue): Position => DIRECTION_STEPS[direction];

/** from から見て to がある向き（縦と横のうち、離れているほう） */
export const getDirectionTo = (from: Position, to: Position): DirectionValue => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? Direction.RIGHT : Direction.LEFT;
  return dy >= 0 ? Direction.DOWN : Direction.UP;
};
