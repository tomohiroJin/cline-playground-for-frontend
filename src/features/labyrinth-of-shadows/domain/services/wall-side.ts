import type { Entity } from '../types';

/** セルから見た、上下左右のどれか1つの向き */
export interface Side {
  readonly dx: number;
  readonly dy: number;
}

const SIDES: readonly Side[] = [
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: -1 },
];

const WALL_CELL = 1;

/** 壁に面した向き。扉・手記など、壁に取り付ける物を置くために使う */
export const wallSides = (maze: number[][], { x, y }: Entity): Side[] =>
  SIDES.filter(({ dx, dy }) => maze[y + dy]?.[x + dx] === WALL_CELL);
