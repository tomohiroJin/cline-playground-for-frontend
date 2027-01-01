/**
 * 敵の一括更新オーケストレーション
 *
 * Policy registry を通じてタイプ別 AI を適用し、移動間隔・衝突・接触/攻撃ダメージを解決する。
 */
import { Enemy } from '../../types/enemy';
import { Wall } from '../../types/gimmicks';
import { GameMap, Position } from '../../types/world';
import { RandomProvider } from '../../ports/random-provider';
import { buildDefaultEnemyAiPolicyRegistry } from './policies';
import {
  canEnemyAttack,
  isStaggered,
  isWindingUp,
  markEnemyAttacking,
  resolveAttackWindup,
  startAttackWindup,
  resolveEnemyAttackState,
  resolveKnockbackState,
} from './attack-state';
import { turnBackPatrol } from './enemy-movement';
import { updatePatrolEnemy } from './behaviors/patrol-behavior';
import { updateChargeEnemy } from './behaviors/charge-behavior';
import { updateRangedEnemy } from './behaviors/ranged-behavior';
import { updateFleeEnemy } from './behaviors/flee-behavior';

const enemyAiPolicyRegistry = buildDefaultEnemyAiPolicyRegistry({
  updatePatrolEnemy,
  updateChargeEnemy,
  updateRangedEnemy,
  updateFleeEnemy,
});

export const updateEnemyAI = (
  enemy: Enemy,
  player: Position,
  map: GameMap,
  currentTime: number,
  random: RandomProvider
): Enemy => {
  const resolved = resolveKnockbackState(enemy, currentTime);
  return enemyAiPolicyRegistry.update({
    enemy: resolved,
    player,
    map,
    currentTime,
    random,
  });
};

export interface EnemyUpdateResult {
  enemies: Enemy[];
  contactDamage: number;
  contactEnemy?: Enemy;
  attackDamage: number;
  attackingEnemy?: Enemy;
}

const toPositionKey = (pos: Position): string => `${pos.x},${pos.y}`;

/** 移動間隔を守って1回分動かす */
const moveEnemy = (
  enemy: Enemy, player: Position, map: GameMap, currentTime: number, random: RandomProvider, speedRatio: number
): Enemy => {
  const moved = updateEnemyAI(enemy, player, map, currentTime, random);
  const moveInterval = 1000 / Math.max(1, enemy.speed * speedRatio);
  const canStep = currentTime - (enemy.lastMoveAt ?? 0) >= moveInterval;
  return canStep
    ? { ...moved, lastMoveAt: currentTime }
    : { ...moved, x: enemy.x, y: enemy.y, lastMoveAt: enemy.lastMoveAt ?? 0 };
};

/**
 * 1体の行動を決める（ひるみ → 構えの続き → 構えに入る → 動く、の順に試す）
 *
 * 構えに入れるときは動かない。隣から踏み込まれて、予兆なしに体当たりを受けるのを防ぐため。
 */
const actEnemy = (
  enemy: Enemy, player: Position, map: GameMap, currentTime: number, random: RandomProvider, walls: Wall[], speedRatio: number
): { enemy: Enemy; isHit: boolean } => {
  if (isStaggered(enemy, currentTime)) return { enemy: resolveKnockbackState(enemy, currentTime), isHit: false };
  if (isWindingUp(enemy)) {
    return resolveAttackWindup(resolveKnockbackState(enemy, currentTime), player, map, currentTime, walls);
  }
  const isInReach = canEnemyAttack(enemy, player, map, currentTime, walls);
  const settled = isInReach
    ? resolveKnockbackState(enemy, currentTime)
    : moveEnemy(enemy, player, map, currentTime, random, speedRatio);
  // 動いて射程に入ったときも、次の更新を待たずに構える
  return canEnemyAttack(settled, player, map, currentTime, walls)
    ? { enemy: startAttackWindup(settled, player, currentTime), isHit: false }
    : { enemy: settled, isHit: false };
};

export const updateEnemiesWithContact = (
  enemies: Enemy[],
  player: Position,
  map: GameMap,
  currentTime: number,
  random: RandomProvider,
  walls: Wall[] = [],
  /** 敵の動きの速さの倍率（脈の光る間だけ速くなる） */
  speedRatio = 1
): EnemyUpdateResult => {
  const occupied = new Set<string>();
  occupied.add(toPositionKey(player));
  for (const enemy of enemies) {
    occupied.add(toPositionKey(enemy));
  }

  const updatedEnemies: Enemy[] = [];
  let contactDamage = 0;
  let contactEnemy: Enemy | undefined;
  let attackDamage = 0;
  let attackingEnemy: Enemy | undefined;

  for (const enemy of enemies) {
    occupied.delete(toPositionKey(enemy));
    const action = actEnemy(enemy, player, map, currentTime, random, walls, speedRatio);
    let candidate = resolveEnemyAttackState(action.enemy, currentTime);
    const candidateKey = toPositionKey(candidate);
    const playerKey = toPositionKey(player);

    if (action.isHit && candidate.damage > attackDamage) {
      attackDamage = candidate.damage;
      attackingEnemy = candidate;
    }

    // 接触判定（死亡済み・死亡アニメーション中の敵は接触ダメージを与えない）
    if (candidateKey === playerKey) {
      if (candidate.hp > 0 && !candidate.isDying && enemy.damage >= contactDamage) {
        contactDamage = enemy.damage;
        contactEnemy = enemy;
      }
      candidate = markEnemyAttacking(candidate, currentTime);
      updatedEnemies.push({ ...candidate, x: enemy.x, y: enemy.y });
      occupied.add(toPositionKey(enemy));
      continue;
    }

    // 他の敵との衝突判定
    if (occupied.has(candidateKey)) {
      updatedEnemies.push(turnBackPatrol({ ...candidate, x: enemy.x, y: enemy.y }));
      occupied.add(toPositionKey(enemy));
      continue;
    }

    updatedEnemies.push(candidate);
    occupied.add(candidateKey);
  }

  return { enemies: updatedEnemies, contactDamage, contactEnemy, attackDamage, attackingEnemy };
};
