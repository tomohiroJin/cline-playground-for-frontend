/**
 * 回避と見切りのテスト
 */
import { createTestEnemy, createTestMap, createTestWall } from '../../__tests__/test-utils';
import { aPlayer } from '../../__tests__/builders/player-builder';
import { GAME_BALANCE } from '../config/game-balance';
import { createPlayer, isPlayerInvincible } from '../entities/player';
import { startAttackWindup } from '../policies/enemy-ai/attack-state';
import { EnemyType } from '../types/enemy';
import { WallType } from '../types/gimmicks';
import { PerkType, PlayerClass } from '../types/player';
import { Direction, TileType } from '../types/world';
import { canDash, dashPlayer } from './dash-service';

const NOW = 10_000;
const map = createTestMap(12, 12);
const { dash, focus } = GAME_BALANCE;
const dashFrom = (player = createPlayer(5, 5), enemies: Parameters<typeof dashPlayer>[2] = [], now = NOW) =>
  dashPlayer(player, Direction.RIGHT, enemies, map, now);

describe('回避の動き', () => {
  it('戦士は2マス、盗賊は3マス進み、進んだ方を向く', () => {
    expect(dashFrom(createPlayer(5, 5, PlayerClass.WARRIOR)).player).toMatchObject({ x: 7, y: 5, direction: 'right' });
    expect(dashFrom(createPlayer(5, 5, PlayerClass.THIEF)).player).toMatchObject({ x: 8, y: 5, direction: 'right' });
  });

  it('壁の手前で止まる', () => {
    expect(dashFrom(createPlayer(9, 5)).player).toMatchObject({ x: 10, y: 5 });
  });

  it('すり抜けられる壁は通り抜ける', () => {
    const walled = map.map(row => [...row]);
    walled[5][6] = TileType.WALL;
    const wall = createTestWall(WallType.PASSABLE, 6, 5);
    expect(dashPlayer(createPlayer(5, 5), Direction.RIGHT, [], walled, NOW, [wall]).player.x).toBe(7);
    expect(dashPlayer(createPlayer(5, 5), Direction.RIGHT, [], walled, NOW).player.x).toBe(5);
  });

  it('敵はすり抜けるが、敵のいるマスには止まらない', () => {
    expect(dashFrom(undefined, [createTestEnemy(EnemyType.CHARGE, 6, 5)]).player.x).toBe(7);
    expect(dashFrom(undefined, [createTestEnemy(EnemyType.CHARGE, 7, 5)]).player.x).toBe(6);
  });

  it('倒れた敵のマスには止まれる', () => {
    expect(dashFrom(undefined, [{ ...createTestEnemy(EnemyType.CHARGE, 7, 5), hp: 0 }]).player.x).toBe(7);
  });

  it('進めないときも、その場で身をかわす', () => {
    const result = dashFrom(createPlayer(10, 5));
    expect(result).toMatchObject({ didDash: true, player: { x: 10, y: 5 }, path: [] });
    expect(isPlayerInvincible(result.player, NOW + 100)).toBe(true);
  });
});

describe('回避の時間', () => {
  it('回避の間だけ攻撃を受けない', () => {
    const { player } = dashFrom();
    expect(isPlayerInvincible(player, NOW + dash.durationMs - 1)).toBe(true);
    expect(isPlayerInvincible(player, NOW + dash.durationMs)).toBe(false);
  });

  it.each([PlayerClass.WARRIOR, PlayerClass.THIEF])('%s は再使用の時間が過ぎるまで回避できない', playerClass => {
    const { player } = dashFrom(createPlayer(2, 5, playerClass));
    const readyAt = NOW + dash.cooldownMs[playerClass];
    expect(canDash(player, readyAt - 1)).toBe(false);
    expect(dashFrom(player, [], readyAt - 1)).toMatchObject({ didDash: false, player: { x: player.x } });
    expect(canDash(player, readyAt)).toBe(true);
  });

  it('軽業を習得していると、次の回避までが短くなる', () => {
    const { player } = dashFrom({ ...createPlayer(2, 5), perks: [PerkType.LIGHT_STEP] });
    expect(player.dashCooldownUntil - NOW).toBeCloseTo(dash.cooldownMs.warrior * GAME_BALANCE.perks.lightStepCooldownRatio);
  });
});

describe('見切り', () => {
  const windingBoss = startAttackWindup(createTestEnemy(EnemyType.BOSS, 4, 5), { x: 5, y: 5 }, NOW);
  const strikeAt = windingBoss.attackWindupUntil ?? 0;

  it.each([PlayerClass.WARRIOR, PlayerClass.THIEF])('%s: 当たる直前に、届くマスから回避すると、しばらく攻撃が強くなり気力がたまる', playerClass => {
    const now = strikeAt - focus.windowMs;
    const result = dashFrom(createPlayer(5, 5, playerClass), [windingBoss], now);
    expect(result.isFocused).toBe(true);
    expect(result.player.focusUntil).toBe(now + focus.durationMs[playerClass]);
    expect(result.player.skillGauge).toBe(GAME_BALANCE.skill.gaugePerFocus);
  });

  it('見切った相手だけがひるみ、構えが解ける', () => {
    const now = strikeAt - 100;
    const bystander = { ...createTestEnemy(EnemyType.PATROL, 10, 10), id: 'bystander' };
    const result = dashFrom(undefined, [windingBoss, bystander], now);
    expect(result.enemies[0]).toMatchObject({ staggeredUntil: result.player.focusUntil, attackWindupUntil: undefined });
    expect(result.enemies[1]).toBe(bystander);
  });

  it('盗賊は戦士より長く、強く攻められる', () => {
    expect(focus.durationMs.thief).toBeGreaterThan(focus.durationMs.warrior);
    expect(focus.damageMultiplier.thief).toBeGreaterThan(focus.damageMultiplier.warrior);
  });

  it('残心を習得していると、攻められる時間が延びる', () => {
    const player = { ...createPlayer(5, 5), perks: [PerkType.LINGERING_FOCUS] };
    const now = strikeAt - 100;
    expect(dashFrom(player, [windingBoss], now).player.focusUntil)
      .toBe(now + focus.durationMs.warrior + GAME_BALANCE.perks.lingeringFocusMs);
  });

  it('早すぎる回避・届かないマスからの回避・倒した敵の構えは、見切りにならない', () => {
    const inTime = strikeAt - 100;
    expect(dashFrom(undefined, [windingBoss], strikeAt - focus.windowMs - 1).isFocused).toBe(false);
    expect(dashFrom(createPlayer(9, 5), [windingBoss], inTime).isFocused).toBe(false);
    expect(dashFrom(undefined, [{ ...windingBoss, hp: 0 }], inTime).isFocused).toBe(false);
    expect(dashFrom(undefined, [createTestEnemy(EnemyType.BOSS, 4, 5)], inTime).player.focusUntil).toBe(0);
  });

  it('気力は上限を超えない', () => {
    const player = { ...aPlayer().at(5, 5).build(), skillGauge: 95 };
    expect(dashFrom(player, [windingBoss], strikeAt - 100).player.skillGauge).toBe(GAME_BALANCE.skill.maxGauge);
  });
});
