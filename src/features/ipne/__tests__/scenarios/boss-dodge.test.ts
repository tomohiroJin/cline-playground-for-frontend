/**
 * ボス戦を、構えを見て離れる動きと、離れずに殴り続ける動きで比べるシナリオテスト
 *
 * 構えの長さ・射程・移動の速さのどれかを変えて、避ける意味がなくなったときに気づくためのもの。
 * 人にとっての難しさを示すものではない。
 */
import { tickGameState } from '../../application/engine/tick-game-state';
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { applyScaling } from '../../application/use-cases/enemy-spawner';
import { getStageConfig } from '../../domain/config/stage-config';
import { StageNumber } from '../../domain/types/stage';
import { createBoss, createMegaBoss } from '../../domain/entities/enemy';
import { createPlayer, movePlayer, updatePlayerDirection } from '../../domain/entities/player';
import { canReach } from '../../domain/policies/enemy-ai/attack-reach';
import { isWindingUp } from '../../domain/policies/enemy-ai/attack-state';
import { getAttackTarget, playerAttack } from '../../domain/services/combat-service';
import { canDash, dashPlayer } from '../../domain/services/dash-service';
import { canMove } from '../../domain/services/collision-service';
import { manhattanDistance } from '../../domain/services/geometry-service';
import { DEFAULT_MOVEMENT_CONFIG, getEffectiveMoveInterval } from '../../domain/services/movement-service';
import { Enemy } from '../../domain/types/enemy';
import { Player, PlayerClass, PlayerClassValue, PlayerStats } from '../../domain/types/player';
import { Direction, DirectionValue, GameMap } from '../../domain/types/world';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { SeededRandomProvider } from '../helpers/scenario-helpers';
import { createTestMap } from '../test-utils';

const DIRECTIONS = Object.values(Direction);
const FRAME_MS = 20;
const TICK_MS = 200;
/** 構えを見てから動き出すまでの時間 */
const REACTION_MS = 250;
const START = 10_000;
const TIME_LIMIT_MS = 120_000;

const step = (player: Player, direction: DirectionValue, map: GameMap) => movePlayer(player, direction, map);

/** 点数がいちばん高いマスへ1歩動く（敵のいるマスには入らない） */
const moveToBest = (player: Player, boss: Enemy, map: GameMap, score: (at: Player) => number): Player => {
  const options = DIRECTIONS.map(direction => step(player, direction, map))
    .filter(at => manhattanDistance(at, player) > 0 && manhattanDistance(at, boss) > 0);
  return options.reduce((best, at) => (score(at) > score(best) ? at : best), player);
};

/** いちばん開けた向きへ離れる（壁ぎわに追い込まれないように、先の空きも見る） */
const openness = (at: Player, map: GameMap): number =>
  DIRECTIONS.filter(direction => { const next = step(at, direction, map); return canMove(map, next.x, next.y) && manhattanDistance(next, at) > 0; }).length;

/**
 * 実際の操作での一撃
 *
 * 攻撃は今の向きに出る。向きだけを変えられるのは攻撃ボタンを押している間なので、
 * 向きが違うときは先に1回空振りし、次の攻撃から当たる。
 */
const strike = (player: Player, enemies: Enemy[], map: GameMap, facing: DirectionValue, now: number) => {
  const result = playerAttack(player, enemies, map, now);
  return { player: updatePlayerDirection(result.player, facing), enemies: result.enemies };
};

const fightBoss = (playerClass: PlayerClassValue, dodges: boolean, seed: number, hp?: number) => {
  const map = createTestMap(12, 12);
  const random = new SeededRandomProvider(seed);
  const created = { ...createPlayer(6, 9, playerClass), lastRegenAt: START };
  let player = hp === undefined ? created : { ...created, hp, maxHp: hp };
  let enemies = [createBoss(5, 2, new SequentialIdGenerator())];
  let nextMoveAt = START;
  let windupSeenAt: number | undefined;
  let now = START;

  while (player.hp > 0 && enemies[0].hp > 0 && now < START + TIME_LIMIT_MS) {
    now += FRAME_MS;
    if (now % TICK_MS === 0) {
      ({ player, enemies } = tickGameState({
        map, player, enemies, items: [], traps: [], walls: [], pendingLevelPoints: 0, currentTime: now, maxLevel: 10, random,
      }));
    }
    const boss = enemies[0];
    windupSeenAt = isWindingUp(boss) ? windupSeenAt ?? now : undefined;
    const flees = dodges && windupSeenAt !== undefined && now - windupSeenAt >= REACTION_MS && canReach(boss, player, map);
    const waits = dodges && windupSeenAt !== undefined && now - windupSeenAt >= REACTION_MS && !flees;
    const facing = DIRECTIONS.find(direction => getAttackTarget(updatePlayerDirection(player, direction), enemies, map));

    if (!flees && facing) {
      ({ player, enemies } = strike(player, enemies, map, facing, now));
    } else if (!waits && now >= nextMoveAt) {
      const sign = flees ? 1 : -1;
      player = moveToBest(player, boss, map, at =>
        sign * manhattanDistance(at, boss) * 10 + (flees ? openness(at, map) : 0));
      nextMoveAt = now + getEffectiveMoveInterval(player, DEFAULT_MOVEMENT_CONFIG.moveInterval, now);
    }
  }
  return { damage: player.damageTaken, isWon: enemies[0].hp <= 0 && player.hp > 0 };
};

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const totalDamage = (playerClass: PlayerClassValue, dodges: boolean) =>
  SEEDS.reduce((sum, seed) => sum + fightBoss(playerClass, dodges, seed, 9999).damage, 0);

describe('ボスの構えを見て避ける意味', () => {
  it.each([PlayerClass.WARRIOR, PlayerClass.THIEF])('%s: 離れる動きは、倒すまでの被ダメージが半分以下になる', playerClass => {
    expect(totalDamage(playerClass, true)).toBeLessThanOrEqual(totalDamage(playerClass, false) / 2);
  });

  it('盗賊は、強化なしでも、避けながらならステージ1のボスを倒せる', () => {
    const wins = SEEDS.filter(seed => fightBoss(PlayerClass.THIEF, true, seed).isWon).length;
    const winsWithoutDodge = SEEDS.filter(seed => fightBoss(PlayerClass.THIEF, false, seed).isWon).length;
    expect(winsWithoutDodge).toBe(0);
    expect(wins).toBeGreaterThanOrEqual(SEEDS.length / 2);
  });
});

/**
 * 見切りを狙う動きと、離れずに殴り続ける動きで、ボス戦を比べる
 *
 * 見切り狙いは、床の赤が濃くなって（構えの残りが短くなって）から回避し、すぐに戻って殴る。
 * 移動・攻撃・向きの変え方は、どちらも実際の操作でできることだけを使う。
 */
const FOCUS_AIM_MS = 250;

/** その層に着いた頃の、攻撃を優先した強化 */
const BUILDS: Record<StageNumber, Partial<PlayerStats>> = {
  1: {},
  2: { attackPower: 6 },
  3: { attackPower: 8, attackRange: 2 },
  4: { attackPower: 10, attackRange: 2 },
  5: { attackPower: 10, attackRange: 3 },
};

const duelBoss = (playerClass: PlayerClassValue, aimsFocus: boolean, seed: number, stage: StageNumber = 1) => {
  const map = createTestMap(12, 12);
  const random = new SeededRandomProvider(seed);
  const created = createPlayer(6, 9, playerClass);
  let player: Player = { ...created, stats: { ...created.stats, ...BUILDS[stage] }, lastRegenAt: START, hp: 9999, maxHp: 9999 };
  const { scaling, bossType, guardian } = getStageConfig(stage);
  const createStageBoss = bossType === 'mega_boss' ? createMegaBoss : createBoss;
  let enemies: Enemy[] = [{
    ...applyScaling(createStageBoss(5, 2, new SequentialIdGenerator()), { ...scaling, hp: scaling.bossHp }),
    windupPattern: guardian.windupPattern,
  }];
  let nextMoveAt = START;
  let focusCount = 0;
  let now = START;
  while (enemies[0].hp > 0 && now < START + TIME_LIMIT_MS) {
    now += FRAME_MS;
    if (now % TICK_MS === 0) {
      ({ player, enemies } = tickGameState({
        map, player, enemies, items: [], traps: [], walls: [], pendingLevelPoints: 0, currentTime: now, maxLevel: 10, random,
      }));
    }
    const boss = enemies[0];
    const rest = isWindingUp(boss) ? (boss.attackWindupUntil ?? now) - now : Infinity;
    if (aimsFocus && rest <= FOCUS_AIM_MS && canReach(boss, player, map) && canDash(player, now)) {
      // いちばん遠くへ離れられる向きへ回避する
      const options = DIRECTIONS.map(direction => dashPlayer(player, direction, enemies, map, now));
      const best = options.reduce((a, b) => (manhattanDistance(b.player, boss) > manhattanDistance(a.player, boss) ? b : a));
      ({ player, enemies } = best);
      focusCount += best.isFocused ? 1 : 0;
      nextMoveAt = now + GAME_BALANCE.dash.durationMs;
      continue;
    }
    const facing = DIRECTIONS.find(direction => getAttackTarget(updatePlayerDirection(player, direction), enemies, map));
    if (facing) {
      ({ player, enemies } = strike(player, enemies, map, facing, now));
    } else if (now >= nextMoveAt) {
      player = moveToBest(player, boss, map, at => -manhattanDistance(at, boss));
      nextMoveAt = now + getEffectiveMoveInterval(player, DEFAULT_MOVEMENT_CONFIG.moveInterval, now);
    }
  }
  return { damage: player.damageTaken, focusCount, isWon: enemies[0].hp <= 0, seconds: (now - START) / 1000 };
};

describe('見切りを狙う意味', () => {
  it.each([PlayerClass.WARRIOR, PlayerClass.THIEF])('%s: 見切りを狙う動きは、倒すまでの被ダメージが半分以下になる', playerClass => {
    const run = (aimsFocus: boolean) => SEEDS.map(seed => duelBoss(playerClass, aimsFocus, seed));
    const sum = (results: ReturnType<typeof run>, key: 'damage' | 'focusCount') =>
      results.reduce((total, result) => total + result[key], 0);
    const aimed = run(true);
    const plain = run(false);
    expect(aimed.every(({ isWon }) => isWon)).toBe(true);
    expect(sum(aimed, 'focusCount')).toBeGreaterThanOrEqual(SEEDS.length);
    expect(sum(aimed, 'damage')).toBeLessThanOrEqual(sum(plain, 'damage') / 2);
  });
});

describe('どの層でも、殴り合うより見切るほうが得になる', () => {
  const STAGES: StageNumber[] = [1, 2, 3, 4, 5];
  const FEW_SEEDS = SEEDS.slice(0, 5);

  it.each(STAGES.flatMap(stage => [[PlayerClass.WARRIOR, stage], [PlayerClass.THIEF, stage]] as const))(
    '%s・第%i層: 倒すまでの時間が延びず、殴り合いは体力の半分より多く失う', (playerClass, stage) => {
      const run = (aimsFocus: boolean) => FEW_SEEDS.map(seed => duelBoss(playerClass, aimsFocus, seed, stage));
      const average = (results: ReturnType<typeof run>, key: 'seconds' | 'damage') =>
        results.reduce((total, result) => total + result[key], 0) / results.length;
      const plain = run(false);
      expect(average(run(true), 'seconds')).toBeLessThanOrEqual(average(plain, 'seconds') * 1.1);
      expect(average(plain, 'damage')).toBeGreaterThan(createPlayer(0, 0, playerClass).maxHp / 2);
    }
  );
});
