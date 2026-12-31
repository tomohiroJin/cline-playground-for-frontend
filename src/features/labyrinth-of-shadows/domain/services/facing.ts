import type { Entity } from '../types';
import { mazeService } from './maze-service';

const DIRECTIONS = [
  { dx: 1, dy: 0, angle: 0 },
  { dx: 0, dy: 1, angle: Math.PI / 2 },
  { dx: -1, dy: 0, angle: Math.PI },
  { dx: 0, dy: -1, angle: -Math.PI / 2 },
] as const;

/** セルから、上下左右の一方向に壁なしで続くセルの数 */
export const countOpenCells = (maze: number[][], { x, y }: Entity, dx: number, dy: number): number => {
  let count = 0;
  while (mazeService.isWalkable(maze, x + dx * (count + 1), y + dy * (count + 1))) count++;
  return count;
};

/** 通路が最も長く続く方向の角度。壁を向いて始まらないようにするために使う */
export const findOpenAngle = (maze: number[][], cell: Entity): number => {
  const openness = (d: (typeof DIRECTIONS)[number]) => countOpenCells(maze, cell, d.dx, d.dy);
  return DIRECTIONS.reduce((best, d) => (openness(d) > openness(best) ? d : best)).angle;
};
