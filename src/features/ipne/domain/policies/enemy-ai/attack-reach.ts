/**
 * 敵の攻撃が届く範囲
 *
 * 当たり判定と、床に示す印の両方がここを使う。示したマスと当たるマスを食い違わせないため。
 */
import { Enemy } from '../../types/enemy';
import { Wall } from '../../types/gimmicks';
import { GameMap, Position } from '../../types/world';
import { canMove } from '../../services/collision-service';
import { manhattanDistance } from '../../services/geometry-service';
import { calculateStep } from './ai-geometry';

type Attacker = Pick<Enemy, 'x' | 'y' | 'attackRange'>;

/** 遠回りをせず、壁を通らずに着ける道があるか */
const hasOpenPath = (from: Position, to: Position, map: GameMap, walls: Wall[]): boolean => {
  const { stepX, stepY } = calculateStep(from, to);
  if (stepX === 0 && stepY === 0) return true;
  const steps: Position[] = [];
  if (stepX !== 0) steps.push({ x: from.x + stepX, y: from.y });
  if (stepY !== 0) steps.push({ x: from.x, y: from.y + stepY });
  return steps.some(({ x, y }) => canMove(map, x, y, walls) && hasOpenPath({ x, y }, to, map, walls));
};

/** 射程（縦横の合計マス数）の内側にいて、間が壁で塞がれていないか */
export const canReach = (enemy: Attacker, target: Position, map: GameMap, walls: Wall[] = []): boolean =>
  enemy.attackRange > 0 &&
  manhattanDistance(enemy, target) <= enemy.attackRange &&
  hasOpenPath(enemy, target, map, walls);

/** 攻撃が届くすべてのマス */
export const getReachTiles = (enemy: Attacker, map: GameMap, walls: Wall[] = []): Position[] => {
  const size = enemy.attackRange * 2 + 1;
  return Array.from({ length: size * size }, (_, index) => ({
    x: enemy.x - enemy.attackRange + (index % size),
    y: enemy.y - enemy.attackRange + Math.floor(index / size),
  })).filter(tile => canReach(enemy, tile, map, walls));
};
