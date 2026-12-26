/** CHARGE/BOSS 型敵のAI更新 */
import { Enemy, EnemyState, EnemyType } from '../../../types/enemy';
import { GameMap, Position } from '../../../types/world';
import { RandomProvider } from '../../../ports/random-provider';
import { GAME_BALANCE } from '../../../config/game-balance';
import { shouldChase, shouldStopChase } from '../ai-geometry';
import { manhattanDistance as getManhattanDistance } from '../../../services/geometry-service';
import { moveEnemyTowards, attemptLunge } from '../enemy-movement';

/**
 * 各ステージのボス（最終ボスを含む）の突進。2マスを一気に詰める
 *
 * 隣にいるときは、プレイヤーを飛び越えてしまうので突進しない。
 */
const lungeAsBoss = (enemy: Enemy, player: Position, map: GameMap, random: RandomProvider): Enemy | null => {
  if (enemy.type !== EnemyType.BOSS && enemy.type !== EnemyType.MEGA_BOSS) return null;
  const distance = getManhattanDistance(enemy, player);
  if (distance < 2) return null;
  const { lungeMaxDistance, lungeNearChance, lungeFarChance } = GAME_BALANCE.enemyAi;
  return attemptLunge(enemy, player, map, lungeMaxDistance, distance <= 2 ? lungeNearChance : lungeFarChance, random);
};

export const updateChargeEnemy = (
  enemy: Enemy,
  player: Position,
  map: GameMap,
  currentTime: number,
  random: RandomProvider
): Enemy => {
  if (enemy.state === EnemyState.KNOCKBACK) return enemy;

  if (shouldChase(enemy, player)) {
    const moved = lungeAsBoss(enemy, player, map, random) ?? moveEnemyTowards(enemy, player, map);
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
    return moveEnemyTowards(enemy, player, map);
  }

  return { ...enemy, state: EnemyState.IDLE };
};
