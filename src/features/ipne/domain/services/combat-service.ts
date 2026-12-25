/**
 * 戦闘処理
 */
import { Direction, GameMap, Position } from '../types/world';
import { Enemy } from '../types/enemy';
import { Player } from '../types/player';
import { Wall, WallType, WallState } from '../types/gimmicks';
import { applyKnockbackToEnemy, damageEnemy, isEnemyAlive } from '../entities/enemy';
import { canPlayerAttack, setAttackCooldown, getEffectiveAttackCooldown } from '../entities/player';
import { canMove, isWall } from './collision-service';
import { damageWall as applyDamageToWall, getWallAt } from '../entities/wall';
import { GAME_BALANCE } from '../config/game-balance';

const COMBAT_CONFIG = {
  playerAttackDamage: GAME_BALANCE.combat.playerAttackDamage,
  attackCooldown: GAME_BALANCE.combat.baseCooldownMs,
  knockbackDistance: GAME_BALANCE.combat.knockbackDistance,
  knockbackDuration: GAME_BALANCE.combat.knockbackDurationMs,
  invincibleDuration: GAME_BALANCE.combat.invincibleDurationMs,
} as const;

export interface PlayerAttackResult {
  player: Player;
  enemies: Enemy[];
  walls?: Wall[];
  attackPosition?: Position;
  didAttack: boolean;
  hitWall?: boolean;
}

/**
 * 攻撃エフェクトを表示する位置を取得（実際にヒットした位置、または最大射程位置）
 */
const getAttackPosition = (player: Player, map: GameMap, enemies: Enemy[], walls: Wall[] = []): Position => {
  const range = player.stats.attackRange;
  const dx = player.direction === Direction.RIGHT ? 1 : player.direction === Direction.LEFT ? -1 : 0;
  const dy = player.direction === Direction.DOWN ? 1 : player.direction === Direction.UP ? -1 : 0;

  // 攻撃距離内で敵がいる位置、または壁の手前、または最大射程の位置を返す
  for (let i = 1; i <= range; i++) {
    const targetX = player.x + dx * i;
    const targetY = player.y + dy * i;

    // 敵がいたらその位置を返す
    const enemy = enemies.find(e => e.x === targetX && e.y === targetY && isEnemyAlive(e));
    if (enemy) {
      return { x: targetX, y: targetY };
    }

    // 破壊可能壁があったらその位置を返す
    const wall = getWallAt(walls, targetX, targetY);
    if (wall && wall.type === WallType.BREAKABLE && wall.state !== WallState.BROKEN) {
      return { x: targetX, y: targetY };
    }

    // 通れない壁に当たったら手前の位置を返す
    if (!canMove(map, targetX, targetY, walls)) {
      return { x: player.x + dx * (i - 1), y: player.y + dy * (i - 1) };
    }
  }

  // 何も当たらなかった場合は最大射程の位置を返す
  return { x: player.x + dx * range, y: player.y + dy * range };
};

/**
 * 攻撃対象の敵を取得（attackRangeマス先まで攻撃可能）
 */
export const getAttackTarget = (
  player: Player,
  enemies: Enemy[],
  map: GameMap,
  walls: Wall[] = []
): Enemy | undefined => {
  const range = player.stats.attackRange;
  const dx = player.direction === Direction.RIGHT ? 1 : player.direction === Direction.LEFT ? -1 : 0;
  const dy = player.direction === Direction.DOWN ? 1 : player.direction === Direction.UP ? -1 : 0;

  // 攻撃距離内の敵を探す（壁があったらそこで止まる）
  for (let i = 1; i <= range; i++) {
    const targetX = player.x + dx * i;
    const targetY = player.y + dy * i;

    // 壁に当たったら探索を終了（壊した壁・すり抜け壁は通す）
    if (!canMove(map, targetX, targetY, walls)) {
      break;
    }

    // 生きている敵がいたら返す
    const enemy = enemies.find(e => e.x === targetX && e.y === targetY && isEnemyAlive(e));
    if (enemy) {
      return enemy;
    }
  }

  return undefined;
};

/**
 * 攻撃対象の破壊可能壁を取得（敵がいない場合のみ）
 */
export const getAttackableWall = (player: Player, walls: Wall[], map: GameMap): Wall | undefined => {
  const range = player.stats.attackRange;
  const dx = player.direction === Direction.RIGHT ? 1 : player.direction === Direction.LEFT ? -1 : 0;
  const dy = player.direction === Direction.DOWN ? 1 : player.direction === Direction.UP ? -1 : 0;

  // 攻撃距離内の破壊可能壁を探す
  for (let i = 1; i <= range; i++) {
    const targetX = player.x + dx * i;
    const targetY = player.y + dy * i;

    // まず破壊可能壁をチェック（壁タイル上にあるため先にチェック）
    const wall = getWallAt(walls, targetX, targetY);
    if (wall && wall.type === WallType.BREAKABLE && wall.state !== WallState.BROKEN) {
      return wall;
    }

    // 壁タイルに当たったら探索を終了（破壊可能壁でない場合）
    if (isWall(map, targetX, targetY)) {
      break;
    }
  }

  return undefined;
};

const applyKnockback = (
  enemy: Enemy,
  direction: Player['direction'],
  map: GameMap,
  currentTime: number,
  walls: Wall[]
): Enemy => {
  let nextX = enemy.x;
  let nextY = enemy.y;

  switch (direction) {
    case Direction.UP:
      nextY -= COMBAT_CONFIG.knockbackDistance;
      break;
    case Direction.DOWN:
      nextY += COMBAT_CONFIG.knockbackDistance;
      break;
    case Direction.LEFT:
      nextX -= COMBAT_CONFIG.knockbackDistance;
      break;
    case Direction.RIGHT:
      nextX += COMBAT_CONFIG.knockbackDistance;
      break;
  }

  const canKnockback = canMove(map, nextX, nextY, walls);
  const moved = canKnockback ? { ...enemy, x: nextX, y: nextY } : enemy;

  return applyKnockbackToEnemy(moved, direction, currentTime + COMBAT_CONFIG.knockbackDuration);
};

export const playerAttack = (
  player: Player,
  enemies: Enemy[],
  map: GameMap,
  currentTime: number,
  walls: Wall[] = []
): PlayerAttackResult => {
  if (!canPlayerAttack(player, currentTime)) {
    return { player, enemies, walls, didAttack: false };
  }

  // 攻撃速度を考慮したクールダウンを計算
  const effectiveCooldown = getEffectiveAttackCooldown(player, COMBAT_CONFIG.attackCooldown);

  // 1. まず敵を探す
  const target = getAttackTarget(player, enemies, map, walls);
  if (target) {
    const updatedEnemies = enemies.map(enemy => {
      if (enemy.id !== target.id) return enemy;
      // プレイヤーの攻撃力ステータスを使用
      const damaged = damageEnemy(enemy, player.stats.attackPower);
      if (!isEnemyAlive(damaged)) {
        return damaged;
      }
      return applyKnockback(damaged, player.direction, map, currentTime, walls);
    });

    return {
      player: setAttackCooldown(player, currentTime, effectiveCooldown),
      enemies: updatedEnemies,
      walls,
      didAttack: true,
      attackPosition: getAttackPosition(player, map, enemies, walls),
    };
  }

  // 2. 敵がいなければ破壊可能壁をチェック
  const wallTarget = getAttackableWall(player, walls, map);
  if (wallTarget) {
    const updatedWalls = walls.map(wall => {
      if (wall.x !== wallTarget.x || wall.y !== wallTarget.y) return wall;
      return applyDamageToWall(wall, player.stats.attackPower);
    });

    return {
      player: setAttackCooldown(player, currentTime, effectiveCooldown),
      enemies,
      walls: updatedWalls,
      didAttack: true,
      hitWall: true,
      attackPosition: getAttackPosition(player, map, enemies, walls),
    };
  }

  // 3. どちらもなければ空振り
  return {
    player: setAttackCooldown(player, currentTime, effectiveCooldown),
    enemies,
    walls,
    didAttack: true,
    attackPosition: getAttackPosition(player, map, enemies, walls),
  };
};

export { COMBAT_CONFIG };
