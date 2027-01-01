/**
 * 敵攻撃アニメーション持続時間テスト（Phase 3-2b）
 *
 * - 敵が攻撃/接触した際に ATTACK 状態に遷移する
 * - 攻撃アニメーションの持続時間を確保する
 * - 持続時間経過後に元の状態に戻る
 */

import { EnemyState, EnemyType } from '../domain/types/enemy';
import { createTestEnemy, createTestMap } from './test-utils';
import { MockRandomProvider } from './mocks/mock-random-provider';
import { updateEnemiesWithContact } from '../domain/policies/enemy-ai/enemy-orchestrator';
import {
  markEnemyAttacking,
  staggerEnemy,
  startAttackWindup,
  resolveEnemyAttackState,
  ENEMY_ATTACK_ANIM_DURATION,
} from '../domain/policies/enemy-ai/attack-state';

describe('敵攻撃アニメーション持続時間（Phase 3-2b）', () => {
  describe('markEnemyAttacking', () => {
    it('敵を ATTACK 状態にマークし、attackAnimUntil を設定する', () => {
      // Arrange
      const enemy = createTestEnemy(EnemyType.PATROL, 3, 3);
      const now = 1000;

      // Act
      const result = markEnemyAttacking(enemy, now);

      // Assert
      expect(result.state).toBe(EnemyState.ATTACK);
      expect(result.attackAnimUntil).toBe(now + ENEMY_ATTACK_ANIM_DURATION);
    });

    it('knockback 状態の敵には適用しない', () => {
      // Arrange
      const enemy = { ...createTestEnemy(EnemyType.CHARGE, 3, 3), state: EnemyState.KNOCKBACK };
      const now = 1000;

      // Act
      const result = markEnemyAttacking(enemy, now);

      // Assert
      expect(result.state).toBe(EnemyState.KNOCKBACK);
    });
  });

  describe('resolveEnemyAttackState', () => {
    it('attackAnimUntil が経過前なら ATTACK 状態を維持する', () => {
      // Arrange
      const enemy = {
        ...createTestEnemy(EnemyType.PATROL, 3, 3),
        state: EnemyState.ATTACK,
        attackAnimUntil: 1500,
      };

      // Act
      const result = resolveEnemyAttackState(enemy, 1200);

      // Assert
      expect(result.state).toBe(EnemyState.ATTACK);
    });

    it('attackAnimUntil が経過後なら IDLE 状態に戻る', () => {
      // Arrange
      const enemy = {
        ...createTestEnemy(EnemyType.PATROL, 3, 3),
        state: EnemyState.ATTACK,
        attackAnimUntil: 1500,
      };

      // Act
      const result = resolveEnemyAttackState(enemy, 1600);

      // Assert
      expect(result.state).toBe(EnemyState.IDLE);
      expect(result.attackAnimUntil).toBeUndefined();
    });

    it('ATTACK 状態でない敵はそのまま返す', () => {
      // Arrange
      const enemy = createTestEnemy(EnemyType.PATROL, 3, 3);

      // Act
      const result = resolveEnemyAttackState(enemy, 1000);

      // Assert
      expect(result).toEqual(enemy);
    });
  });

  describe('ENEMY_ATTACK_ANIM_DURATION', () => {
    it('300ms である', () => {
      expect(ENEMY_ATTACK_ANIM_DURATION).toBe(300);
    });
  });
});

describe('ひるみ', () => {
  const NOW = 1000;
  const map = createTestMap(9, 9);
  const boss = staggerEnemy(startAttackWindup(createTestEnemy(EnemyType.BOSS, 3, 3), { x: 4, y: 3 }, NOW), NOW + 1000);
  const update = (now: number) =>
    updateEnemiesWithContact([boss], { x: 4, y: 3 }, map, now, new MockRandomProvider(0));

  it('構えが解け、その間は動かず攻撃もしない', () => {
    const { enemies, attackDamage, contactDamage } = update(NOW + 999);
    expect(enemies[0]).toMatchObject({ x: 3, y: 3, attackWindupUntil: undefined });
    expect([attackDamage, contactDamage]).toEqual([0, 0]);
  });

  it('終わると、また構えに入る', () => {
    expect(update(NOW + 1000).enemies[0].attackWindupUntil).toBeGreaterThan(NOW + 1000);
  });
});
