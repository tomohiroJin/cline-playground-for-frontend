import { createEnemy } from '../../domain/entities/enemy';
import { createItem } from '../../domain/entities/item';
import { createPlayer } from '../../domain/entities/player';
import { createTrap } from '../../domain/entities/trap';
import { EnemyType } from '../../domain/types/enemy';
import { ItemType } from '../../domain/types/items';
import { TileType } from '../../domain/types/world';
import { TrapState, TrapType } from '../../domain/types/gimmicks';
import { tickGameState, TickDisplayEffect, TickSoundEffect } from './tick-game-state';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { MockRandomProvider } from '../../__tests__/mocks/mock-random-provider';

const idGen = new SequentialIdGenerator();

describe('tickGameState', () => {
  const createFloorMap = (size: number) =>
    Array.from({ length: size }, () => Array.from({ length: size }, () => TileType.FLOOR));

  const createBaseInput = () => ({
    map: createFloorMap(7),
    player: createPlayer(2, 2),
    enemies: [createEnemy(EnemyType.PATROL, 4, 4, idGen)],
    items: [],
    traps: [],
    walls: [],
    pendingLevelPoints: 0,
    currentTime: 1000,
    maxLevel: 10,
    random: new MockRandomProvider(0.5),
  });

  test('無敵解除後に接触ダメージが適用され、音エフェクトが返ること', () => {
    const input = createBaseInput();
    const expiredInvinciblePlayer = {
      ...input.player,
      isInvincible: true,
      invincibleUntil: 900,
    };
    const survivingEnemy = createEnemy(EnemyType.PATROL, 5, 5, idGen);
    const deadEnemy = { ...createEnemy(EnemyType.PATROL, 6, 6, idGen), hp: 0 };
    const damagedPlayer = { ...expiredInvinciblePlayer, hp: expiredInvinciblePlayer.hp - 2, isInvincible: true };

    const updateEnemiesWithContact = jest.fn().mockReturnValue({
      enemies: [survivingEnemy, deadEnemy],
      contactDamage: 2,
      contactEnemy: survivingEnemy,
      attackDamage: 0,
    });
    const resolvePlayerDamage = jest
      .fn()
      .mockReturnValueOnce({ player: damagedPlayer, tookDamage: true, actualDamage: 2 });
    const resolveItemPickupEffects = jest.fn().mockReturnValue({
      player: damagedPlayer,
      remainingItems: [],
      triggerLevelUp: false,
      triggerMapReveal: false,
      triggerKeyPickup: false,
      events: [],
    });

    const result = tickGameState(
      { ...input, player: expiredInvinciblePlayer },
      {
        updateEnemiesWithContact,
        resolvePlayerDamage,
        resolveItemPickupEffects,
      }
    );

    expect(updateEnemiesWithContact.mock.calls[0][1].isInvincible).toBe(false);
    expect(result.player.hp).toBe(expiredInvinciblePlayer.hp - 2);
    expect(result.enemies).toHaveLength(1);
    expect(result.effects).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: 'sound', type: TickSoundEffect.PLAYER_DAMAGE })])
    );
  });

  test('アイテム取得イベントから効果音・表示エフェクト・レベルアップポイントを生成すること', () => {
    const input = createBaseInput();
    const levelUpItem = createItem(ItemType.LEVEL_UP, input.player.x, input.player.y, idGen);
    const mapRevealItem = createItem(ItemType.MAP_REVEAL, input.player.x, input.player.y, idGen);
    const nextPlayer = { ...input.player };
    const updateEnemiesWithContact = jest.fn().mockReturnValue({
      enemies: input.enemies,
      contactDamage: 0,
      attackDamage: 0,
    });
    const resolveItemPickupEffects = jest.fn().mockReturnValue({
      player: nextPlayer,
      remainingItems: [],
      triggerLevelUp: true,
      triggerMapReveal: true,
      triggerKeyPickup: false,
      events: [
        { itemId: levelUpItem.id, effectType: 'level_up', healed: false },
        { itemId: mapRevealItem.id, effectType: 'map_reveal', healed: true },
      ],
    });

    const result = tickGameState(
      { ...input, items: [levelUpItem, mapRevealItem] },
      {
        updateEnemiesWithContact,
        resolveItemPickupEffects,
      }
    );

    expect(result.pendingLevelPoints).toBe(1);
    expect(result.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'sound', type: TickSoundEffect.ITEM_PICKUP }),
        expect.objectContaining({ kind: 'sound', type: TickSoundEffect.HEAL }),
        expect.objectContaining({ kind: 'sound', type: TickSoundEffect.LEVEL_UP }),
        expect.objectContaining({ kind: 'display', type: TickDisplayEffect.MAP_REVEALED }),
      ])
    );
  });

  test('ステージのレベル上限に達していると、レベルアップアイテムを取ってもポイントが増えないこと', () => {
    const input = createBaseInput();
    const levelUpItem = createItem(ItemType.LEVEL_UP, input.player.x, input.player.y, idGen);

    const result = tickGameState({
      ...input,
      player: { ...input.player, level: input.maxLevel },
      enemies: [],
      items: [levelUpItem],
    });

    expect(result.pendingLevelPoints).toBe(0);
    expect(result.items).toHaveLength(0);
  });

  test('罠発動で罠更新・ダメージエフェクトが適用されること', () => {
    // Arrange: DAMAGE罠をプレイヤー位置に配置（実際のtrap関数を使用）
    const input = createBaseInput();
    const trap = createTrap(TrapType.DAMAGE, input.player.x, input.player.y, idGen);
    const updateEnemiesWithContact = jest.fn().mockReturnValue({
      enemies: input.enemies,
      contactDamage: 0,
      attackDamage: 0,
    });
    const resolveItemPickupEffects = jest.fn().mockReturnValue({
      player: input.player,
      remainingItems: input.items,
      triggerLevelUp: false,
      triggerMapReveal: false,
      triggerKeyPickup: false,
      events: [],
    });

    // Act
    const result = tickGameState(
      { ...input, traps: [trap] },
      {
        updateEnemiesWithContact,
        resolveItemPickupEffects,
      }
    );

    // Assert: DAMAGE罠（damage: 3）が発動し、罠状態がREVEALEDに変更
    expect(result.traps[0].state).toBe(TrapState.REVEALED);
    expect(result.player.hp).toBe(input.player.hp - 3);
    expect(result.effects).toEqual(
      expect.arrayContaining([
        { kind: 'sound', type: TickSoundEffect.TRAP_TRIGGERED },
        { kind: 'sound', type: TickSoundEffect.PLAYER_DAMAGE },
      ])
    );
  });

  test('テレポート罠が発動し、random が resolveTraps に渡されること', () => {
    // Arrange
    const input = createBaseInput();
    const random = new MockRandomProvider(0.5);
    const trap = createTrap(TrapType.TELEPORT, input.player.x, input.player.y, idGen);
    const updateEnemiesWithContact = jest.fn().mockReturnValue({
      enemies: input.enemies,
      contactDamage: 0,
      attackDamage: 0,
    });
    const resolveItemPickupEffects = jest.fn().mockReturnValue({
      player: input.player,
      remainingItems: input.items,
      triggerLevelUp: false,
      triggerMapReveal: false,
      triggerKeyPickup: false,
      events: [],
    });

    // Act
    const result = tickGameState(
      { ...input, traps: [trap], random },
      {
        updateEnemiesWithContact,
        resolveItemPickupEffects,
      }
    );

    // Assert: テレポート罠が発動し、プレイヤー位置が変更される
    expect(result.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'sound', type: TickSoundEffect.TELEPORT }),
      ])
    );
    // テレポートによりプレイヤーの位置が変わる
    expect(result.player.x !== input.player.x || result.player.y !== input.player.y).toBe(true);
  });
});
