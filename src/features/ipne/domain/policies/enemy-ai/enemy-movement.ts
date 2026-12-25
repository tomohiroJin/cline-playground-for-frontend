/**
 * 敵の移動エンジン
 *
 * マップ衝突（collision-service）を考慮した1ステップ移動を提供する。
 * 方向計算は ai-geometry の calculateStep に集約。
 */
import { Enemy, EnemyState } from '../../types/enemy';
import { GameMap, Position } from '../../types/world';
import { canMove } from '../../services/collision-service';
import { findPath } from '../../services/pathfinder-service';
import { calculateStep } from './ai-geometry';
import { manhattanDistance as getManhattanDistance } from '../../services/geometry-service';
import { RandomProvider } from '../../ports/random-provider';

/** ターゲットへ1歩近づく（横優先/縦優先を距離差で決定、塞がれたら停止） */
const stepTowards = (enemy: Enemy, target: Position, map: GameMap): Position => {
  const { stepX, stepY } = calculateStep(enemy, target);
  // calculateStep は符号(stepX/stepY)のみを返すため、横優先/縦優先の判定に必要な
  // 差分の絶対値はここで別途計算する
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const tryHorizontal = Math.abs(dx) >= Math.abs(dy);

  const candidates: Position[] = tryHorizontal
    ? [
        { x: enemy.x + stepX, y: enemy.y },
        { x: enemy.x, y: enemy.y + stepY },
      ]
    : [
        { x: enemy.x, y: enemy.y + stepY },
        { x: enemy.x + stepX, y: enemy.y },
      ];

  for (const pos of candidates) {
    if (canMove(map, pos.x, pos.y)) return pos;
  }
  return { x: enemy.x, y: enemy.y };
};

/** プレイヤーから1歩離れる（4方向を順に試行） */
const stepAway = (enemy: Enemy, player: Position, map: GameMap): Position => {
  // 逃走方向（プレイヤーの反対）を得るため、from/to を逆順（player→enemy）で渡す
  const { stepX, stepY } = calculateStep(player, enemy);
  const candidates: Position[] = [
    { x: enemy.x + stepX, y: enemy.y },
    { x: enemy.x, y: enemy.y + stepY },
    { x: enemy.x - stepX, y: enemy.y },
    { x: enemy.x, y: enemy.y - stepY },
  ];
  for (const pos of candidates) {
    if (canMove(map, pos.x, pos.y)) return pos;
  }
  return { x: enemy.x, y: enemy.y };
};

/** 突進（最大距離内かつ確率成立時、2マス先まで一気に移動） */
export const attemptLunge = (
  enemy: Enemy,
  target: Position,
  map: GameMap,
  maxDistance: number,
  chance: number,
  random: RandomProvider
): Enemy | null => {
  const distance = getManhattanDistance(enemy, target);
  if (distance > maxDistance) return null;
  if (random.random() > chance) return null;

  const { stepX, stepY } = calculateStep(enemy, target);
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const preferHorizontal = Math.abs(dx) >= Math.abs(dy);

  const firstStep = preferHorizontal
    ? { x: enemy.x + stepX, y: enemy.y }
    : { x: enemy.x, y: enemy.y + stepY };
  const secondStep = preferHorizontal
    ? { x: enemy.x + stepX * 2, y: enemy.y }
    : { x: enemy.x, y: enemy.y + stepY * 2 };

  if (!canMove(map, firstStep.x, firstStep.y)) return null;
  if (!canMove(map, secondStep.x, secondStep.y)) return null;
  return { ...enemy, x: secondStep.x, y: secondStep.y };
};

/** ランダムな方向に1歩移動 */
const stepRandom = (enemy: Enemy, map: GameMap, random: RandomProvider): Position => {
  const directions = [
    { x: enemy.x + 1, y: enemy.y },
    { x: enemy.x - 1, y: enemy.y },
    { x: enemy.x, y: enemy.y + 1 },
    { x: enemy.x, y: enemy.y - 1 },
  ];
  const shuffled = random.shuffle(directions);
  for (const pos of shuffled) {
    if (canMove(map, pos.x, pos.y)) return pos;
  }
  return { x: enemy.x, y: enemy.y };
};

export const moveEnemyTowards = (enemy: Enemy, target: Position, map: GameMap): Enemy => {
  const next = stepTowards(enemy, target, map);
  return { ...enemy, x: next.x, y: next.y };
};

/**
 * 初期位置へ1歩戻る
 *
 * 向きだけで近づくと、間に壁があるところで止まり続けるため、最短経路をたどる。
 */
export const moveEnemyHome = (enemy: Enemy, map: GameMap): Enemy => {
  const next = findPath(map, { x: enemy.x, y: enemy.y }, enemy.homePosition)[1];
  return next ? { ...enemy, x: next.x, y: next.y } : moveEnemyTowards(enemy, enemy.homePosition, map);
};

export const moveEnemyAway = (enemy: Enemy, player: Position, map: GameMap): Enemy => {
  const next = stepAway(enemy, player, map);
  return { ...enemy, x: next.x, y: next.y };
};

export const moveEnemyRandom = (enemy: Enemy, map: GameMap, random: RandomProvider): Enemy => {
  const next = stepRandom(enemy, map, random);
  return { ...enemy, x: next.x, y: next.y };
};

/**
 * 巡回経路に沿って1歩進む
 *
 * 目標に着いたかは実際の位置で決める。移動間隔の待ちや衝突で動けなかった回に、
 * 目標だけが先へ進むのを防ぐため。
 */
export const moveEnemyAlongPatrolPath = (
  enemy: Enemy,
  path: Position[],
  map: GameMap,
  random: RandomProvider
): Enemy => {
  const index = (enemy.patrolIndex ?? 0) % path.length;
  const reached = enemy.x === path[index].x && enemy.y === path[index].y;
  const patrolIndex = reached ? (index + 1) % path.length : index;

  const moved = moveEnemyTowards(enemy, path[patrolIndex], map);
  // 追跡のあとなど、経路の外で壁に突き当たったときは、止まらずに抜け出す
  const isStuck = moved.x === enemy.x && moved.y === enemy.y;
  return { ...(isStuck ? moveEnemyRandom(enemy, map, random) : moved), patrolIndex };
};

/**
 * 巡回中に道をふさがれた敵を、逆向きに進ませる
 *
 * 経路は「端まで進んで戻る」1周なので、同じマスを逆向きに通る番号が必ずある。
 */
export const turnBackPatrol = (enemy: Enemy): Enemy => {
  const isPatrolling = enemy.state === EnemyState.PATROL || enemy.state === EnemyState.IDLE;
  const length = enemy.patrolPath?.length ?? 0;
  if (!isPatrolling || length === 0) return enemy;
  return { ...enemy, patrolIndex: (length - (enemy.patrolIndex ?? 0) + 2) % length };
};
