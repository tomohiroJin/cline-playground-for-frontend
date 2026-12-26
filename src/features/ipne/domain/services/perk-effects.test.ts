/**
 * 特性の効果のテスト
 */
import { aPlayer } from '../../__tests__/builders/player-builder';
import { createTestMap } from '../../__tests__/test-utils';
import { MockRandomProvider } from '../../__tests__/mocks/mock-random-provider';
import { resolveTraps } from '../../application/use-cases/resolve-traps';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { createBoss, createPatrolEnemy, createSpecimenEnemy, processEnemyDeath } from '../entities/enemy';
import { damagePlayer, healOnKill } from '../entities/player';
import { createDamageTrap, createSlowTrap, createTeleportTrap } from '../entities/trap';
import { EnemyState } from '../types/enemy';
import { ItemType } from '../types/items';
import { PerkType, PerkTypeValue } from '../types/player';
import { Direction, TileType } from '../types/world';
import { playerAttack } from './combat-service';

const ids = new SequentialIdGenerator();
const withPerks = (...perks: PerkTypeValue[]) => ({
  ...aPlayer().at(2, 2).withStats({ attackPower: 3 }).build(), direction: Direction.RIGHT, perks,
});

describe('剛撃', () => {
  const map = createTestMap(10, 10);
  const hit = (perks: PerkTypeValue[], onMap = map) =>
    playerAttack(withPerks(...perks), [createBoss(3, 2, ids)], onMap, 1000).enemies[0].x;

  it('敵を2マス弾き飛ばす', () => {
    expect(hit([])).toBe(4);
    expect(hit([PerkType.HEAVY_BLOW])).toBe(5);
  });

  it('壁の手前で止まる', () => {
    const walled = createTestMap(10, 10);
    walled[2][5] = TileType.WALL;
    expect(hit([PerkType.HEAVY_BLOW], walled)).toBe(4);
  });
});

describe('ダメージが変わる特性', () => {
  const damageOf = (player: ReturnType<typeof withPerks>, state = createBoss(3, 2, ids).state) => {
    const boss = { ...createBoss(3, 2, ids), state };
    return boss.hp - playerAttack(player, [boss], createTestMap(10, 10), 1000).enemies[0].hp;
  };

  it('背水は HP が3割以下の間だけ攻撃力を上げる', () => {
    const player = { ...withPerks(PerkType.LAST_STAND), maxHp: 20 };
    expect(damageOf({ ...player, hp: 7 })).toBe(3);
    expect(damageOf({ ...player, hp: 6 })).toBe(5);
    expect(damageOf({ ...withPerks(), maxHp: 20, hp: 6 })).toBe(3);
  });

  it('不意打ちは、気づいていない敵にだけ2倍になる', () => {
    expect(damageOf(withPerks(PerkType.AMBUSH), EnemyState.IDLE)).toBe(6);
    expect(damageOf(withPerks(PerkType.AMBUSH), EnemyState.PATROL)).toBe(6);
    expect(damageOf(withPerks(PerkType.AMBUSH), EnemyState.CHASE)).toBe(3);
    expect(damageOf(withPerks(), EnemyState.IDLE)).toBe(3);
  });
});

it('残影は被弾後の無敵時間を延ばす', () => {
  expect(damagePlayer(withPerks(), 1, 1000, 1000).player.invincibleUntil).toBe(2000);
  expect(damagePlayer(withPerks(PerkType.AFTERIMAGE), 1, 1000, 1000).player.invincibleUntil).toBe(2500);
});

it('戦利の活力は撃破で HP を回復し、最大値は超えない', () => {
  const player = { ...withPerks(PerkType.KILL_HEAL), maxHp: 20 };
  expect(healOnKill({ ...player, hp: 5 }).hp).toBe(6);
  expect(healOnKill({ ...player, hp: 20 }).hp).toBe(20);
  expect(healOnKill({ ...player, perks: [], hp: 5 }).hp).toBe(5);
});

describe('罠よけ', () => {
  const step = (trap: ReturnType<typeof createDamageTrap>) => resolveTraps({
    player: withPerks(PerkType.TRAP_WARD), traps: [trap], currentTime: 1000, invincibleDuration: 1000,
    map: createTestMap(10, 10), random: new MockRandomProvider(0),
  });

  it('ダメージ罠と減速罠を受けず、罠の位置は分かる', () => {
    const before = withPerks(PerkType.TRAP_WARD);
    for (const trap of [createDamageTrap(2, 2, ids), createSlowTrap(2, 2, ids)]) {
      const { player, traps } = step(trap);
      expect(player).toEqual(before);
      expect(traps[0].state).toBe('revealed');
    }
  });

  it('転移罠では飛ばされる', () => {
    expect(step(createTeleportTrap(2, 2, ids)).player).not.toMatchObject({ x: 2, y: 2 });
  });
});

describe('コンボ中の撃破', () => {
  const dead = { ...createPatrolEnemy(3, 3, ids), hp: 0 };

  it('3コンボ以上なら、確率で回復薬を落とす', () => {
    expect(processEnemyDeath(dead, ids, 0, 0, 2).droppedItem).toBeNull();
    expect(processEnemyDeath(dead, ids, 0, 0, 3).droppedItem?.type).toBe(ItemType.HEALTH_SMALL);
    expect(processEnemyDeath(dead, ids, 0.99, 0, 3).droppedItem).toBeNull();
  });

  it('標本型の元のドロップは変わらない', () => {
    const specimen = { ...createSpecimenEnemy(3, 3, ids), hp: 0 };
    expect(processEnemyDeath(specimen, ids, 0, 0.99, 5).droppedItem?.type).toBe(ItemType.LEVEL_UP);
  });
});
