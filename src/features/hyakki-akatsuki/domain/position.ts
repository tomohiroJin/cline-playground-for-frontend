/**
 * 盤面の座標。x は西（左）から東（右）へ、y は北（上）から南（下）へ、どちらも 0 から数える。
 */
import { BOARD_SIZE } from './rules';

export { BOARD_SIZE };

export type Position = {
  readonly x: number;
  readonly y: number;
};

export type Direction = 'up' | 'down' | 'left' | 'right';

export const DIRECTION_OFFSETS: Readonly<Record<Direction, Position>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const addPosition = (position: Position, offset: Position): Position => ({
  x: position.x + offset.x,
  y: position.y + offset.y,
});

export const scalePosition = (offset: Position, factor: number): Position => ({
  x: offset.x * factor,
  y: offset.y * factor,
});

export const subtractPosition = (a: Position, b: Position): Position => ({ x: a.x - b.x, y: a.y - b.y });

export const movePosition = (position: Position, direction: Direction): Position =>
  addPosition(position, DIRECTION_OFFSETS[direction]);

const isInsideRange = (value: number): boolean => Number.isInteger(value) && value >= 0 && value < BOARD_SIZE;

export const isInsideBoard = (position: Position): boolean => isInsideRange(position.x) && isInsideRange(position.y);

export const isSamePosition = (a: Position, b: Position): boolean => a.x === b.x && a.y === b.y;

export const toPositionKey = (position: Position): string => `${position.x},${position.y}`;

/** 上下左右の隣へのずれ */
export const ORTHOGONAL_OFFSETS: ReadonlyArray<Position> = Object.values(DIRECTION_OFFSETS);
