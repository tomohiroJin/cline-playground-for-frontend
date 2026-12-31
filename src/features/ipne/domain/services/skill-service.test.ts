/**
 * 職業技と気力のテスト
 */
import { createTestEnemy, createTestMap } from '../../__tests__/test-utils';
import { GAME_BALANCE } from '../config/game-balance';
import { createPlayer, isPlayerInvincible } from '../entities/player';
import { Enemy, EnemyType } from '../types/enemy';
import { Player, PlayerClass, PlayerClassValue } from '../types/player';
import { Direction, TileType } from '../types/world';
import { addSkillGauge, canUseSkill, executeSkill } from './skill-service';

const NOW = 10_000;
const { skill } = GAME_BALANCE;
const map = createTestMap(14, 14);
const ready = (playerClass: PlayerClassValue, x = 5, y = 5): Player => ({
  ...createPlayer(x, y, playerClass), direction: Direction.RIGHT, skillGauge: skill.maxGauge,
});
const toughEnemy = (x: number, y: number): Enemy => ({ ...createTestEnemy(EnemyType.CHARGE, x, y), hp: 50, maxHp: 50 });
const damages = (before: Enemy[], after: Enemy[]) => before.map((enemy, i) => enemy.hp - after[i].hp);

describe('気力', () => {
  it('上限までたまり、満タンのときだけ技を使える', () => {
    const player = createPlayer(5, 5);
    expect(addSkillGauge(player, 60).skillGauge).toBe(60);
    expect(addSkillGauge({ ...player, skillGauge: 60 }, 60).skillGauge).toBe(skill.maxGauge);
    expect(canUseSkill({ ...player, skillGauge: skill.maxGauge - 1 })).toBe(false);
    expect(canUseSkill(ready(PlayerClass.WARRIOR))).toBe(true);
  });

  it('足りなければ何も起きず、使うと空になる', () => {
    const enemies = [toughEnemy(6, 5)];
    const short = { ...ready(PlayerClass.WARRIOR), skillGauge: 99 };
    expect(executeSkill(short, enemies, map, NOW)).toEqual({ player: short, enemies, effect: undefined });
    expect(executeSkill(ready(PlayerClass.WARRIOR), enemies, map, NOW).player.skillGauge).toBe(0);
  });

  it.each([PlayerClass.WARRIOR, PlayerClass.THIEF])('%s は技の間、攻撃を受けない', playerClass => {
    const { player } = executeSkill(ready(playerClass), [], map, NOW);
    expect(isPlayerInvincible(player, NOW + skill.invincibleMs - 1)).toBe(true);
    expect(isPlayerInvincible(player, NOW + skill.invincibleMs)).toBe(false);
  });
});

describe('旋風斬り（戦士）', () => {
  it('周囲2マスの敵すべてに攻撃力の2倍を与える', () => {
    const enemies = [toughEnemy(6, 5), toughEnemy(4, 4), toughEnemy(5, 7), toughEnemy(8, 5), toughEnemy(7, 6)];
    const { enemies: after, effect } = executeSkill(ready(PlayerClass.WARRIOR), enemies, map, NOW);
    expect(damages(enemies, after)).toEqual([4, 4, 4, 0, 0]);
    expect(effect).toMatchObject({ kind: 'whirlwind', from: { x: 5, y: 5 }, to: { x: 5, y: 5 }, startedAt: NOW });
    expect(effect?.tiles).toHaveLength(13);
  });

  it('壁の向こうの敵には届かない', () => {
    const walled = map.map(row => [...row]);
    walled[5][6] = TileType.WALL;
    const enemies = [toughEnemy(7, 5)];
    expect(executeSkill(ready(PlayerClass.WARRIOR), enemies, walled, NOW).enemies[0].hp).toBe(50);
  });

  it('当たった敵を、自分から遠ざかる向きへ弾き飛ばす', () => {
    const { enemies: [right, up] } = executeSkill(ready(PlayerClass.WARRIOR), [toughEnemy(6, 5), toughEnemy(5, 4)], map, NOW);
    expect(right).toMatchObject({ x: 8, y: 5, state: 'knockback', knockbackDirection: 'right' });
    expect(up).toMatchObject({ x: 5, y: 2, knockbackDirection: 'up' });
  });

  it('弾き飛ばした敵どうしを、同じマスに重ねない', () => {
    const { enemies } = executeSkill(ready(PlayerClass.WARRIOR, 9, 5), [toughEnemy(10, 5), toughEnemy(11, 5)], map, NOW);
    expect(new Set(enemies.map(({ x, y }) => `${x},${y}`)).size).toBe(2);
  });
});

describe('影走り（盗賊）', () => {
  it('5マス駆け抜け、通り道の敵すべてに攻撃力の3倍を与える', () => {
    const enemies = [toughEnemy(6, 5), toughEnemy(8, 5), toughEnemy(7, 6)];
    const result = executeSkill(ready(PlayerClass.THIEF), enemies, map, NOW);
    expect(result.player).toMatchObject({ x: 10, y: 5 });
    expect(damages(enemies, result.enemies)).toEqual([3, 3, 0]);
    expect(result.effect).toMatchObject({ kind: 'shadow_run', from: { x: 5, y: 5 }, to: { x: 10, y: 5 } });
  });

  it('壁の手前で止まり、生き残った敵のマスには止まらない', () => {
    const enemies = [toughEnemy(12, 5)];
    const result = executeSkill(ready(PlayerClass.THIEF, 10, 5), enemies, map, NOW);
    expect(result.player.x).toBe(11);
    expect(result.enemies[0].hp).toBe(47);
  });

  it('攻撃力の特性を反映する', () => {
    const player: Player = { ...ready(PlayerClass.THIEF), perks: ['ambush'] };
    expect(executeSkill(player, [toughEnemy(6, 5)], map, NOW).enemies[0].hp).toBe(44);
  });
});
