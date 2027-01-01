/**
 * マスに着いた瞬間の、品と罠の解決のテスト
 */
import { aPlayer } from '../../__tests__/builders/player-builder';
import { MockRandomProvider } from '../../__tests__/mocks/mock-random-provider';
import { createTestItem, createTestMap } from '../../__tests__/test-utils';
import { createDamageTrap } from '../../domain/entities/trap';
import { ItemType, ItemTypeValue } from '../../domain/types/items';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { TickSoundEffect } from '../engine/tick-game-state';
import { resolveArrival, ResolveArrivalInput } from './resolve-arrival';

const item = (type: ItemTypeValue, x: number, y: number) => createTestItem(type, x, y);
const arrive = (input: Partial<ResolveArrivalInput> = {}) => resolveArrival({
  player: aPlayer().at(5, 5).build(), items: [], traps: [], map: createTestMap(12, 12),
  pendingLevelPoints: 0, maxLevel: 10, currentTime: 1000, invincibleDuration: 1000, random: new MockRandomProvider(0),
  ...input,
});

describe('resolveArrival', () => {
  it('着いたマスの鍵を拾い、音を知らせる', () => {
    const result = arrive({ items: [item(ItemType.KEY, 5, 5), item(ItemType.HEALTH_SMALL, 6, 5)] });
    expect(result.player.hasKey).toBe(true);
    expect(result.items.map(({ type }) => type)).toEqual([ItemType.HEALTH_SMALL]);
    expect(result.effects).toContainEqual(expect.objectContaining({ type: TickSoundEffect.KEY_PICKUP }));
  });

  it('通り抜けたマスの品も拾うが、罠は着いたマスだけで働く', () => {
    const ids = new SequentialIdGenerator();
    const result = arrive({
      passed: [{ x: 4, y: 5 }], items: [item(ItemType.KEY, 4, 5)],
      traps: [createDamageTrap(4, 5, ids)],
    });
    expect(result.player).toMatchObject({ x: 5, y: 5, hasKey: true, damageTaken: 0 });
    expect(arrive({ traps: [createDamageTrap(5, 5, ids)] }).player.damageTaken).toBeGreaterThan(0);
  });

  it('レベルアップの品は、上限までだけ強化になる', () => {
    const items = [item(ItemType.LEVEL_UP, 5, 5)];
    expect(arrive({ items }).pendingLevelPoints).toBe(1);
    expect(arrive({ items, maxLevel: 1 }).pendingLevelPoints).toBe(0);
  });

  it('倒れた後は、薬の上にいても何も起きない', () => {
    const fallen = { ...aPlayer().at(5, 5).build(), hp: 0 };
    const items = [item(ItemType.HEALTH_SMALL, 5, 5)];
    expect(arrive({ player: fallen, items })).toMatchObject({ player: { hp: 0 }, items, effects: [] });
  });
});
