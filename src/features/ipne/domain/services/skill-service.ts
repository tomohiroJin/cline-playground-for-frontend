/**
 * 職業技（戦士: 旋風斬り、盗賊: 影走り）と気力
 */
import { GAME_BALANCE } from '../config/game-balance';
import { damageEnemy, isEnemyAlive } from '../entities/enemy';
import { hasPerk } from '../entities/player';
import { getReachTiles } from '../policies/enemy-ai/attack-reach';
import { Enemy } from '../types/enemy';
import { Wall } from '../types/gimmicks';
import { PerkType, Player, PlayerClass, PlayerClassValue } from '../types/player';
import { SkillEffect, SkillKind, SkillKindValue } from '../types/skill';
import { GameMap, Position } from '../types/world';
import { getAttackDamage, pushEnemy } from './combat-service';
import { getDirectionTo } from './geometry-service';
import { getSkillPower } from './insight-service';
import { traceOpenLine, trimToLanding } from './line-movement';

const { skill, dash, perks } = GAME_BALANCE;

/** 技の見た目を出す時間（ms） */
const EFFECT_MS = 450;

export const SKILLS: Record<PlayerClassValue, { kind: SkillKindValue; name: string; description: string }> = {
  [PlayerClass.WARRIOR]: {
    kind: SkillKind.WHIRLWIND,
    name: '旋風斬り',
    description: `周囲${skill.whirlwind.range}マスの敵すべてに攻撃力の${skill.whirlwind.damageMultiplier}倍を与え、弾き飛ばす`,
  },
  [PlayerClass.THIEF]: {
    kind: SkillKind.SHADOW_RUN,
    name: '影走り',
    description: `向いている方向へ最大${skill.shadowRun.range}マス駆け抜け、通り道の敵すべてに攻撃力の${skill.shadowRun.damageMultiplier}倍を与える`,
  },
};

export interface SkillResult {
  player: Player;
  enemies: Enemy[];
  /** 出した技。気力が足りず出なかったときは undefined */
  effect?: SkillEffect;
}

export const addSkillGauge = (player: Player, amount: number): Player => ({
  ...player,
  skillGauge: Math.min(
    skill.maxGauge,
    player.skillGauge + amount * (hasPerk(player, PerkType.INNER_FIRE) ? perks.innerFireGaugeMultiplier : 1)
  ),
});

export const canUseSkill = (player: Player): boolean => player.skillGauge >= skill.maxGauge;

const isOnTile = ({ x, y }: Position, tiles: readonly Position[]): boolean => tiles.some(tile => tile.x === x && tile.y === y);

const createEffect = (kind: SkillKindValue, tiles: Position[], from: Position, to: Position, now: number): SkillEffect => ({
  kind, tiles, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, startedAt: now, until: now + EFFECT_MS,
});

/** 技を使った後の共通の状態（気力を使い切り、短い間だけ攻撃を受けない） */
const spendGauge = (player: Player, now: number): Player => ({
  ...player, skillGauge: 0, evadeUntil: Math.max(player.evadeUntil, now + skill.invincibleMs),
});

const getSkillDamage = (player: Player, enemy: Enemy, multiplier: number): number =>
  Math.round(getAttackDamage(player, enemy) * multiplier * getSkillPower(player));

const performWhirlwind = (player: Player, enemies: Enemy[], map: GameMap, now: number, walls: Wall[]): SkillResult => {
  const { range, damageMultiplier, knockbackDistance } = skill.whirlwind;
  const tiles = getReachTiles({ x: player.x, y: player.y, attackRange: range }, map, walls);
  const struck = enemies.map(enemy =>
    isOnTile(enemy, tiles) ? damageEnemy(enemy, getSkillDamage(player, enemy, damageMultiplier)) : enemy
  );
  // 1体ずつ順に弾く。先に動かした敵の位置も避けるので、敵どうしが重ならない
  const pushed = struck.reduce<Enemy[]>((result, enemy, i) => {
    if (enemy.hp === enemies[i].hp || !isEnemyAlive(enemy)) return result;
    const others = result.filter(({ id }) => id !== enemy.id);
    const moved = pushEnemy(enemy, getDirectionTo(player, enemy), knockbackDistance, map, now, walls, others);
    return result.map(current => (current.id === enemy.id ? moved : current));
  }, struck);
  return { player: spendGauge(player, now), enemies: pushed, effect: createEffect(SkillKind.WHIRLWIND, tiles, player, player, now) };
};

const performShadowRun = (player: Player, enemies: Enemy[], map: GameMap, now: number, walls: Wall[]): SkillResult => {
  const { range, damageMultiplier } = skill.shadowRun;
  const line = traceOpenLine(player, player.direction, range, map, walls);
  const struck = enemies.map(enemy =>
    isOnTile(enemy, line) ? damageEnemy(enemy, getSkillDamage(player, enemy, damageMultiplier)) : enemy
  );
  const { x, y } = trimToLanding(line, struck).pop() ?? player;
  return {
    player: { ...spendGauge(player, now), x, y, dashUntil: now + dash.durationMs },
    enemies: struck,
    effect: createEffect(SkillKind.SHADOW_RUN, line, player, { x, y }, now),
  };
};

/** 職業の技を出す。気力が満タンでなければ何も起きない */
export const executeSkill = (
  player: Player, enemies: Enemy[], map: GameMap, now: number, walls: Wall[] = []
): SkillResult => {
  if (!canUseSkill(player)) return { player, enemies };
  return player.playerClass === PlayerClass.WARRIOR
    ? performWhirlwind(player, enemies, map, now, walls)
    : performShadowRun(player, enemies, map, now, walls);
};
