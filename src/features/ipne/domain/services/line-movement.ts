/**
 * 一気に駆け抜ける動き（回避・影走り）の、通り道と止まる位置
 */
import { isEnemyAlive } from '../entities/enemy';
import { Enemy } from '../types/enemy';
import { Wall } from '../types/gimmicks';
import { DirectionValue, GameMap, Position } from '../types/world';
import { canMove } from './collision-service';
import { getDirectionStep } from './geometry-service';

/** その向きへ、壁に当たるまでに通れるマス（最大 distance マス） */
export const traceOpenLine = (
  from: Position, direction: DirectionValue, distance: number, map: GameMap, walls: Wall[] = []
): Position[] => {
  const step = getDirectionStep(direction);
  const line = Array.from({ length: distance }, (_, i) => ({ x: from.x + step.x * (i + 1), y: from.y + step.y * (i + 1) }));
  const blockedAt = line.findIndex(({ x, y }) => !canMove(map, x, y, walls));
  return blockedAt === -1 ? line : line.slice(0, blockedAt);
};

/** 通り道のうち、実際に進むマス（敵のいるマスには止まらないので、その手前まで） */
export const trimToLanding = (line: readonly Position[], enemies: readonly Enemy[]): Position[] => {
  const isFree = ({ x, y }: Position) => !enemies.some(enemy => isEnemyAlive(enemy) && enemy.x === x && enemy.y === y);
  const landing = line.map(isFree).lastIndexOf(true);
  return line.slice(0, landing + 1);
};
