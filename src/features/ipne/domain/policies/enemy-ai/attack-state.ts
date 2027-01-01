/**
 * 敵の攻撃可否・攻撃/ノックバックアニメーション状態の解決
 */
import { Enemy, EnemyState, EnemyType, EnemyTypeValue } from '../../types/enemy';
import { Wall } from '../../types/gimmicks';
import { GameMap, Position } from '../../types/world';
import { GAME_BALANCE } from '../../config/game-balance';
import { AI_CONFIG } from './ai-geometry';
import { canReach } from './attack-reach';

/** 敵攻撃アニメーションの持続時間（ms） */
export const ENEMY_ATTACK_ANIM_DURATION = GAME_BALANCE.enemyAi.attackAnimDurationMs;

/**
 * 死亡済み・死亡アニメーション中の敵は攻撃できない。
 * 敵は死亡演出のため最大 DEATH_ANIMATION_DURATION の間ゲーム状態に残るが、
 * その間に攻撃を成立させない（撃破直後の「最後っ屁攻撃」を防止する不変条件）。
 */
const isAbleToAct = (enemy: Enemy): boolean => enemy.hp > 0 && !enemy.isDying;

/** 敵が攻撃（の構え）に入れるかどうか */
export const canEnemyAttack = (
  enemy: Enemy,
  player: Position,
  map: GameMap,
  currentTime: number,
  walls: Wall[] = []
): boolean => {
  if (!isAbleToAct(enemy)) return false;
  if (currentTime < enemy.attackCooldownUntil) return false;
  return canReach(enemy, player, map, walls);
};

/** 敵の攻撃クールダウンを設定 */
export const setEnemyAttackCooldown = (enemy: Enemy, currentTime: number): Enemy => {
  const cooldown =
    enemy.type === EnemyType.BOSS
      ? GAME_BALANCE.enemyAi.bossAttackCooldownMs
      : AI_CONFIG.attackCooldown;
  return { ...enemy, attackCooldownUntil: currentTime + cooldown };
};

const WINDUP_BOSS_TYPES: readonly EnemyTypeValue[] = [EnemyType.BOSS, EnemyType.MINI_BOSS, EnemyType.MEGA_BOSS];

/** 次の構えの長さ（ms） */
export const getAttackWindupMs = ({ type, windupPattern, windupCount = 0 }: Enemy): number =>
  windupPattern?.[windupCount % windupPattern.length] ??
  (WINDUP_BOSS_TYPES.includes(type) ? GAME_BALANCE.enemyAi.bossAttackWindupMs : GAME_BALANCE.enemyAi.attackWindupMs);

/** 構えの残りの割合（1 = 構え始め、0 = 当たる瞬間） */
export const getWindupRest = ({ attackWindupUntil, attackWindupMs }: Enemy, now: number): number =>
  attackWindupUntil === undefined || !attackWindupMs ? 0 : Math.max(0, (attackWindupUntil - now) / attackWindupMs);

/** 攻撃の構えの途中か */
export const isWindingUp = (enemy: Enemy): boolean => isAbleToAct(enemy) && enemy.attackWindupUntil !== undefined;

/** 見切られてひるんでいるか */
export const isStaggered = (enemy: Enemy, now: number): boolean => now < (enemy.staggeredUntil ?? 0);

/** 構えを解いてひるませる */
export const staggerEnemy = (enemy: Enemy, until: number): Enemy => ({
  ...enemy, attackWindupUntil: undefined, staggeredUntil: until,
});

/**
 * 攻撃の構えに入る
 *
 * 次の攻撃までの間隔はここから数える。構えの分だけ攻撃の回数が減り、立ち止まって
 * 殴り合っても楽になるのを防ぐため。
 */
export const startAttackWindup = (enemy: Enemy, player: Position, now: number): Enemy => {
  const windupMs = getAttackWindupMs(enemy);
  return {
    ...setEnemyAttackCooldown(enemy, now),
    state: enemy.state === EnemyState.KNOCKBACK ? enemy.state : EnemyState.CHASE,
    lastKnownPlayerPos: { x: player.x, y: player.y },
    lastSeenAt: now,
    attackWindupUntil: now + windupMs,
    attackWindupMs: windupMs,
    windupCount: (enemy.windupCount ?? 0) + 1,
  };
};

/**
 * 敵を攻撃状態にマークする
 * knockback 状態の敵には適用しない
 */
export const markEnemyAttacking = (
  enemy: Enemy, now: number, durationMs: number = ENEMY_ATTACK_ANIM_DURATION
): Enemy => {
  if (enemy.state === EnemyState.KNOCKBACK) return enemy;
  return {
    ...enemy,
    state: EnemyState.ATTACK,
    attackAnimUntil: now + durationMs,
  };
};

/** 構えの続き。構え終えたら攻撃し、まだ届く所にプレイヤーがいれば当たる */
export const resolveAttackWindup = (
  enemy: Enemy,
  player: Position,
  map: GameMap,
  now: number,
  walls: Wall[] = []
): { enemy: Enemy; isHit: boolean } => {
  if (!isWindingUp(enemy) || now < (enemy.attackWindupUntil ?? 0)) return { enemy, isHit: false };
  const released = markEnemyAttacking({ ...enemy, attackWindupUntil: undefined }, now, GAME_BALANCE.enemyAi.strikeAnimDurationMs);
  return { enemy: released, isHit: canReach(enemy, player, map, walls) };
};

/**
 * 敵の攻撃アニメーション状態を解決する
 * 持続時間経過後に IDLE 状態に戻す
 */
export const resolveEnemyAttackState = (enemy: Enemy, now: number): Enemy => {
  if (enemy.state !== EnemyState.ATTACK) return enemy;
  if (enemy.attackAnimUntil === undefined) return { ...enemy, state: EnemyState.IDLE };
  if (now < enemy.attackAnimUntil) return enemy;
  return { ...enemy, state: EnemyState.IDLE, attackAnimUntil: undefined };
};

/** ノックバック状態を解決する（持続時間経過後に IDLE へ） */
export const resolveKnockbackState = (enemy: Enemy, currentTime: number): Enemy => {
  if (enemy.state !== EnemyState.KNOCKBACK) return enemy;
  if (enemy.knockbackUntil === undefined) return { ...enemy, state: EnemyState.IDLE };
  if (currentTime < enemy.knockbackUntil) return enemy;
  return { ...enemy, state: EnemyState.IDLE, knockbackDirection: undefined, knockbackUntil: undefined };
};
