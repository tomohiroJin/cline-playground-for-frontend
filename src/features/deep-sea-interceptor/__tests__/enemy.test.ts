// ============================================================================
// Deep Sea Interceptor - 敵の種別判定のテスト
// ============================================================================

import { isBoss, isBossType, isMidboss, isMidbossType } from '../domain/entities/enemy';
import { EntityFactory } from '../entities';
import type { EnemyType } from '../types';

describe('敵の種別判定', () => {
  describe('isBossType', () => {
    it('boss タイプを正しく判定すること', () => {
      expect(isBossType('boss')).toBe(true);
      expect(isBossType('boss1')).toBe(true);
      expect(isBossType('boss5')).toBe(true);
    });

    it('通常敵タイプはボスでないこと', () => {
      expect(isBossType('basic')).toBe(false);
      expect(isBossType('fast')).toBe(false);
    });

    it('ミッドボスタイプはボスでないこと', () => {
      expect(isBossType('midboss1')).toBe(false);
    });
  });

  describe('isMidbossType', () => {
    it('midboss タイプを正しく判定すること', () => {
      expect(isMidbossType('midboss1')).toBe(true);
      expect(isMidbossType('midboss5')).toBe(true);
    });

    it('通常敵やボスはミッドボスでないこと', () => {
      expect(isMidbossType('basic')).toBe(false);
      expect(isMidbossType('boss1')).toBe(false);
    });
  });
});

describe('isBoss', () => {
  test('boss タイプを正しく判定すること', () => {
    const boss = EntityFactory.enemy('boss', 200, -60);
    expect(isBoss(boss)).toBe(true);
  });

  test('boss1〜boss5 タイプを正しく判定すること', () => {
    for (const type of ['boss1', 'boss2', 'boss3', 'boss4', 'boss5'] as EnemyType[]) {
      const enemy = EntityFactory.enemy(type, 200, -60);
      expect(isBoss(enemy)).toBe(true);
    }
  });

  test('通常の敵はボスではないこと', () => {
    for (const type of ['basic', 'fast', 'shooter', 'tank'] as EnemyType[]) {
      const enemy = EntityFactory.enemy(type, 100, 50);
      expect(isBoss(enemy)).toBe(false);
    }
  });

  test('ミッドボスはボスではないこと', () => {
    const midboss = EntityFactory.enemy('midboss1', 200, -60);
    expect(isBoss(midboss)).toBe(false);
  });
});

describe('isMidboss', () => {
  test('midboss1〜midboss5 を正しく判定すること', () => {
    for (const type of ['midboss1', 'midboss2', 'midboss3', 'midboss4', 'midboss5'] as EnemyType[]) {
      const enemy = EntityFactory.enemy(type, 200, -60);
      expect(isMidboss(enemy)).toBe(true);
    }
  });

  test('通常の敵はミッドボスではないこと', () => {
    const enemy = EntityFactory.enemy('basic', 100, 50);
    expect(isMidboss(enemy)).toBe(false);
  });

  test('ボスはミッドボスではないこと', () => {
    const boss = EntityFactory.enemy('boss1', 200, -60);
    expect(isMidboss(boss)).toBe(false);
  });
});
