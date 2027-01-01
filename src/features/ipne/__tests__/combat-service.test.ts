import {
  playerAttack,
  COMBAT_CONFIG,
  getAttackTarget,
  getAttackableWall,
} from '../domain/services/combat-service';
import { GAME_BALANCE } from '../domain/config/game-balance';
import { PlayerClass } from '../domain/types/player';
import { Direction } from '../domain/types/world';
import { WallType, WallState } from '../domain/types/gimmicks';
import { aPlayer } from './builders/player-builder';
import { anEnemy } from './builders/enemy-builder';
import { aMap } from './builders/map-builder';
import { createTestWall } from './test-utils';

describe('combat', () => {
  const testMap = aMap(7, 7).build();

  test('前方1タイルの敵にダメージを与えること', () => {
    const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
    const enemy = anEnemy().at(3, 2).build();

    const result = playerAttack(player, [enemy], testMap, 1000);
    expect(result.enemies[0].hp).toBe(enemy.hp - player.stats.attackPower);
  });

  test('範囲外の敵にはダメージが入らないこと', () => {
    const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
    const enemy = anEnemy().at(4, 2).build();

    const result = playerAttack(player, [enemy], testMap, 1000);
    expect(result.enemies[0].hp).toBe(enemy.hp);
  });

  describe('攻撃力の反映', () => {
    test('attackPowerステータスに応じたダメージを与えること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackPower: 5 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(3, 2).build();

      const result = playerAttack(player, [enemy], testMap, 1000);
      expect(result.enemies[0].hp).toBe(Math.max(0, enemy.hp - 5));
    });

    test('攻撃力1でも正しくダメージを与えること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackPower: 1 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(3, 2).build();

      const result = playerAttack(player, [enemy], testMap, 1000);
      expect(result.enemies[0].hp).toBe(enemy.hp - 1);
    });

    test('攻撃力に応じて敵を倒せること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackPower: 4 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(3, 2).build();

      const result = playerAttack(player, [enemy], testMap, 1000);
      expect(result.enemies[0].hp).toBe(0);
    });
  });

  describe('攻撃距離の反映', () => {
    test('attackRangeが2の場合、2マス先の敵を攻撃できること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackRange: 2 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(4, 2).build();

      const target = getAttackTarget(player, [enemy], testMap);
      expect(target).toBeDefined();
      expect(target?.id).toBe(enemy.id);
    });

    test('attackRangeが1の場合、2マス先の敵を攻撃できないこと', () => {
      const player = aPlayer().at(2, 2).withStats({ attackRange: 1 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(4, 2).build();

      const target = getAttackTarget(player, [enemy], testMap);
      expect(target).toBeUndefined();
    });

    test('攻撃距離内に壁がある場合、壁の向こうの敵は攻撃できないこと', () => {
      const map = aMap(7, 7).withWall(3, 2).build();
      const player = aPlayer().at(2, 2).withStats({ attackRange: 3 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(5, 2).build();

      const target = getAttackTarget(player, [enemy], map);
      expect(target).toBeUndefined();
    });

    test('攻撃距離内で最も近い敵を攻撃すること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackRange: 3 }).withDirection(Direction.RIGHT).build();
      const nearEnemy = anEnemy().withId('near').at(3, 2).build();
      const farEnemy = anEnemy().withId('far').at(5, 2).build();

      const target = getAttackTarget(player, [nearEnemy, farEnemy], testMap);
      expect(target?.id).toBe(nearEnemy.id);
    });
  });

  describe('攻撃速度の反映', () => {
    test('attackSpeedが0.5の場合、クールダウンが半分になること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackSpeed: 0.5 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(3, 2).build();

      const result = playerAttack(player, [enemy], testMap, 1000);
      expect(result.player.attackCooldownUntil).toBe(1000 + COMBAT_CONFIG.attackCooldown * 0.5);
    });

    test('attackSpeedが1.0の場合、標準のクールダウンになること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackSpeed: 1.0 }).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(3, 2).build();

      const result = playerAttack(player, [enemy], testMap, 1000);
      expect(result.player.attackCooldownUntil).toBe(1000 + COMBAT_CONFIG.attackCooldown);
    });
  });

  test('クールダウン中は攻撃できないこと', () => {
    const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
    const enemy = anEnemy().at(3, 2).build();

    const first = playerAttack(player, [enemy], testMap, 1000);
    const second = playerAttack(first.player, first.enemies, testMap, 1100);
    expect(second.didAttack).toBe(false);
  });

  test('ノックバックで1タイル移動すること', () => {
    const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
    const enemy = anEnemy().at(3, 2).build();

    const result = playerAttack(player, [enemy], testMap, 1000);
    const movedEnemy = result.enemies[0];
    expect(movedEnemy.x).toBe(4);
    expect(movedEnemy.y).toBe(2);
  });

  describe('特殊壁のあるマスとノックバック', () => {
    // (4, 2) が壁タイル。特殊壁の状態で通れるかが変わる
    const map = aMap(7, 7).withWall(4, 2).build();
    const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();

    test.each([
      ['壊した壁', createTestWall(WallType.BREAKABLE, 4, 2, WallState.BROKEN, 0)],
      ['すり抜け壁', createTestWall(WallType.PASSABLE, 4, 2, WallState.INTACT)],
    ])('%sのマスへ敵を押し込めること', (_name, wall) => {
      const enemy = anEnemy().at(3, 2).withHp(10).build();
      const result = playerAttack(player, [enemy], map, 1000, [wall]);
      expect(result.enemies[0]).toMatchObject({ x: 4, y: 2 });
    });

    test('壊れていない壁のマスへは押し込めないこと', () => {
      const enemy = anEnemy().at(3, 2).withHp(10).build();
      const wall = createTestWall(WallType.BREAKABLE, 4, 2, WallState.INTACT, 3);
      const result = playerAttack(player, [enemy], map, 1000, [wall]);
      expect(result.enemies[0]).toMatchObject({ x: 3, y: 2 });
    });

    test('押し込んだ敵にも、続けて攻撃が当たること', () => {
      const enemy = anEnemy().at(4, 2).withHp(10).build();
      const wall = createTestWall(WallType.BREAKABLE, 4, 2, WallState.BROKEN, 0);
      const near = aPlayer().at(3, 2).withDirection(Direction.RIGHT).build();
      const result = playerAttack(near, [enemy], map, 1000, [wall]);
      expect(result.enemies[0].hp).toBeLessThan(10);
      expect(result.attackPosition).toEqual({ x: 4, y: 2 });
    });
  });

  describe('破壊可能壁への攻撃', () => {
    test('敵がいない場合、破壊可能壁にダメージを与えること', () => {
      const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
      const wall = createTestWall(WallType.BREAKABLE, 3, 2, WallState.INTACT, 3);

      const result = playerAttack(player, [], testMap, 1000, [wall]);
      expect(result.hitWall).toBe(true);
      expect(result.walls).toBeDefined();
      expect(result.walls![0].hp).toBe(3 - player.stats.attackPower);
    });

    test('敵がいる場合は、壁より敵を優先して攻撃すること', () => {
      const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
      const enemy = anEnemy().at(3, 2).build();
      const wall = createTestWall(WallType.BREAKABLE, 4, 2, WallState.INTACT, 3);

      const result = playerAttack(player, [enemy], testMap, 1000, [wall]);
      expect(result.hitWall).toBeUndefined();
      expect(result.enemies[0].hp).toBeLessThan(enemy.hp);
      expect(result.walls![0].hp).toBe(3);
    });

    test('壊れた壁には攻撃しないこと', () => {
      const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
      const wall = createTestWall(WallType.BREAKABLE, 3, 2, WallState.BROKEN, 0);

      const result = playerAttack(player, [], testMap, 1000, [wall]);
      expect(result.hitWall).toBeUndefined();
      expect(result.didAttack).toBe(true);
    });

    test('攻撃力が壁のHPを上回ると壁が壊れること', () => {
      const player = aPlayer().at(2, 2).withStats({ attackPower: 5 }).withDirection(Direction.RIGHT).build();
      const wall = createTestWall(WallType.BREAKABLE, 3, 2, WallState.INTACT, 3);

      const result = playerAttack(player, [], testMap, 1000, [wall]);
      expect(result.walls![0].hp).toBe(0);
      expect(result.walls![0].state).toBe(WallState.BROKEN);
    });

    test('getAttackableWallで破壊可能壁を取得できること', () => {
      const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
      const wall = createTestWall(WallType.BREAKABLE, 3, 2, WallState.INTACT, 3);

      const target = getAttackableWall(player, [wall], testMap);
      expect(target).toBeDefined();
      expect(target?.x).toBe(3);
      expect(target?.y).toBe(2);
    });

    test('通常壁は攻撃対象にならないこと', () => {
      const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
      const wall = createTestWall(WallType.NORMAL, 3, 2, WallState.INTACT);

      const target = getAttackableWall(player, [wall], testMap);
      expect(target).toBeUndefined();
    });

    test('壁タイル上の破壊可能壁も攻撃できること', () => {
      const map = aMap(7, 7).withWall(3, 2).build();
      const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
      const wall = createTestWall(WallType.BREAKABLE, 3, 2, WallState.INTACT, 3);

      const target = getAttackableWall(player, [wall], map);
      expect(target).toBeDefined();
      expect(target?.x).toBe(3);
      expect(target?.y).toBe(2);
    });

    test('壁タイル上の破壊可能壁にダメージを与えられること', () => {
      const map = aMap(7, 7).withWall(3, 2).build();
      const player = aPlayer().at(2, 2).withDirection(Direction.RIGHT).build();
      const wall = createTestWall(WallType.BREAKABLE, 3, 2, WallState.INTACT, 3);

      const result = playerAttack(player, [], map, 1000, [wall]);
      expect(result.hitWall).toBe(true);
      expect(result.walls).toBeDefined();
      expect(result.walls![0].hp).toBe(3 - player.stats.attackPower);
    });
  });
});

describe('見切りの後の攻撃', () => {
  const map = aMap(9, 9).build();
  const focused = { ...aPlayer().at(4, 4).withDirection(Direction.RIGHT).build(), focusUntil: 2000 };
  const enemy = { ...anEnemy().at(5, 4).build(), hp: 20, maxHp: 20 };

  test('続く間は何度当てても強く、盗賊は戦士より倍率が高いこと', () => {
    const damageOf = (player: typeof focused) => {
      const result = playerAttack(player, [enemy], map, 1999);
      expect(result.player.focusUntil).toBe(2000);
      return (enemy.hp - result.enemies[0].hp) / player.stats.attackPower;
    };
    const { damageMultiplier } = GAME_BALANCE.focus;
    expect(damageOf(focused)).toBe(damageMultiplier.warrior);
    expect(damageOf({ ...focused, playerClass: PlayerClass.THIEF })).toBe(damageMultiplier.thief);
  });

  test('ひるんだ敵は弾き飛ばされず、続けて殴れること', () => {
    const staggered = { ...enemy, staggeredUntil: 2000 };
    expect(playerAttack(focused, [staggered], map, 1000).enemies[0]).toMatchObject({ x: 5, y: 4, state: enemy.state });
    expect(playerAttack(focused, [staggered], map, 2000).enemies[0].x).toBe(6);
  });

  test('時間が過ぎると、元の強さに戻ること', () => {
    const late = playerAttack(focused, [enemy], map, 2000);
    expect(enemy.hp - late.enemies[0].hp).toBe(focused.stats.attackPower);
  });
});
