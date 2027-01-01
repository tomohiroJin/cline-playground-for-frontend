/**
 * 回避と見切り
 */
import { GAME_BALANCE } from '../config/game-balance';
import { hasPerk } from '../entities/player';
import { canReach } from '../policies/enemy-ai/attack-reach';
import { isWindingUp, staggerEnemy } from '../policies/enemy-ai/attack-state';
import { Enemy } from '../types/enemy';
import { Wall } from '../types/gimmicks';
import { PerkType, Player } from '../types/player';
import { DirectionValue, GameMap, Position } from '../types/world';
import { getDashDistance, getFocusWindowBonus } from './insight-service';
import { traceOpenLine, trimToLanding } from './line-movement';
import { addSkillGauge } from './skill-service';

const { dash, focus, perks, skill } = GAME_BALANCE;

export interface DashResult {
  player: Player;
  /** 見切った相手がひるんだ後の敵 */
  enemies: Enemy[];
  didDash: boolean;
  /** 当たる直前の攻撃をかわしたか（見切り） */
  isFocused: boolean;
  /** 進んだマス（止まったマスを含む） */
  path: Position[];
}

export const canDash = (player: Player, now: number): boolean => now >= player.dashCooldownUntil;

/** いまの位置に、もうすぐ攻撃を当てる敵か */
const isAboutToStrike = (enemy: Enemy, player: Player, map: GameMap, now: number, walls: Wall[]): boolean =>
  isWindingUp(enemy) && (enemy.attackWindupUntil ?? 0) - now <= focus.windowMs + getFocusWindowBonus(player) && canReach(enemy, player, map, walls);

/** 見切った後に攻められる時間（ms） */
export const getFocusDuration = (player: Player): number =>
  focus.durationMs[player.playerClass] + (hasPerk(player, PerkType.LINGERING_FOCUS) ? perks.lingeringFocusMs : 0);

const getDashCooldown = (player: Player): number =>
  dash.cooldownMs[player.playerClass] * (hasPerk(player, PerkType.LIGHT_STEP) ? perks.lightStepCooldownRatio : 1);

/** 指定した向きへ回避する。進めないときも、その場で攻撃をかわす */
export const dashPlayer = (
  player: Player, direction: DirectionValue, enemies: Enemy[], map: GameMap, now: number, walls: Wall[] = []
): DashResult => {
  if (!canDash(player, now)) return { player, enemies, didDash: false, isFocused: false, path: [] };

  const path = trimToLanding(traceOpenLine(player, direction, getDashDistance(player), map, walls), enemies);
  const { x, y } = path[path.length - 1] ?? player;
  const moved: Player = {
    ...player,
    x, y, direction,
    dashUntil: now + dash.durationMs,
    evadeUntil: Math.max(player.evadeUntil, now + dash.durationMs),
    dashCooldownUntil: now + getDashCooldown(player),
  };
  const strikers = enemies.filter(enemy => isAboutToStrike(enemy, player, map, now, walls));
  if (strikers.length === 0) return { player: moved, enemies, didDash: true, isFocused: false, path };

  // 見切り: かわした相手をひるませる。構えが解けるので、同じ攻撃が後から当たることもない
  const focusUntil = now + getFocusDuration(player);
  return {
    player: { ...addSkillGauge(moved, skill.gaugePerFocus), focusUntil },
    enemies: enemies.map(enemy => (strikers.includes(enemy) ? staggerEnemy(enemy, focusUntil) : enemy)),
    didDash: true, isFocused: true, path,
  };
};
