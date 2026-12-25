/** CHARGE/BOSS 型敵のAI更新 */
import { Enemy, EnemyState, EnemyType } from '../../../types/enemy';
import { GameMap, Position } from '../../../types/world';
import { RandomProvider } from '../../../ports/random-provider';
import { shouldChase, shouldStopChase } from '../ai-geometry';
import { manhattanDistance as getManhattanDistance } from '../../../services/geometry-service';
import { moveEnemyTowards, attemptLunge } from '../enemy-movement';

export const updateChargeEnemy = (
  enemy: Enemy,
  player: Position,
  map: GameMap,
  currentTime: number,
  random: RandomProvider
): Enemy => {
  if (enemy.state === EnemyState.KNOCKBACK) return enemy;

  if (shouldChase(enemy, player)) {
    const moved = moveEnemyTowards(enemy, player, map);
    return {
      ...moved,
      state: EnemyState.CHASE,
      lastKnownPlayerPos: player,
      lastSeenAt: currentTime,
    };
  }

  if (enemy.state === EnemyState.CHASE && shouldStopChase(enemy, player, currentTime)) {
    return { ...enemy, state: EnemyState.IDLE };
  }

  if (enemy.state === EnemyState.CHASE) {
    if (enemy.type === EnemyType.BOSS) {
      const distance = getManhattanDistance(enemy, player);
      const lungeChance = distance <= 2 ? 0.55 : distance <= 4 ? 0.4 : 0.25;
      const lungeRange = distance <= 2 ? 3 : 4;
      const lunge = attemptLunge(enemy, player, map, lungeRange, lungeChance, random);
      return lunge ?? moveEnemyTowards(enemy, player, map);
    }
    const lunge = attemptLunge(enemy, player, map, 2, 0.2, random);
    return lunge ?? moveEnemyTowards(enemy, player, map);
  }

  return { ...enemy, state: EnemyState.IDLE };
};
