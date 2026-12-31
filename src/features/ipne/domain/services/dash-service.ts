/**
 * 回避と見切り
 */
import { GAME_BALANCE } from '../config/game-balance';
import { canReach } from '../policies/enemy-ai/attack-reach';
import { isWindingUp } from '../policies/enemy-ai/attack-state';
import { Enemy } from '../types/enemy';
import { Wall } from '../types/gimmicks';
import { Player } from '../types/player';
import { DirectionValue, GameMap, Position } from '../types/world';
import { traceOpenLine, trimToLanding } from './line-movement';
import { addSkillGauge } from './skill-service';

const { dash, focus, skill, enemyAi } = GAME_BALANCE;

export interface DashResult {
  player: Player;
  didDash: boolean;
  /** 当たる直前の攻撃をかわしたか（見切り） */
  isFocused: boolean;
  /** 進んだマス（止まったマスを含む） */
  path: Position[];
}

export const canDash = (player: Player, now: number): boolean => now >= player.dashCooldownUntil;

/** いまの位置に、もうすぐ当たる攻撃の時刻（構えの終わり） */
const findImminentStrikes = (player: Player, enemies: readonly Enemy[], map: GameMap, now: number, walls: Wall[]): number[] =>
  enemies.flatMap(enemy => {
    if (!isWindingUp(enemy) || enemy.attackWindupUntil === undefined) return [];
    const isImminent = enemy.attackWindupUntil - now <= focus.windowMs && canReach(enemy, player, map, walls);
    return isImminent ? [enemy.attackWindupUntil] : [];
  });

/**
 * 見切りの効果
 *
 * 敵の攻撃は構えの後の更新で当たるので、その更新まで攻撃を受けないようにする
 * （見切りの表示が出たのに、同じ攻撃が当たるのを防ぐ）。
 */
const applyFocus = (player: Player, strikes: readonly number[], now: number): Player => ({
  ...addSkillGauge(player, skill.gaugePerFocus),
  focusUntil: now + focus.durationMs,
  evadeUntil: Math.max(player.evadeUntil, Math.max(...strikes) + enemyAi.updateIntervalMs + 1),
});

/** 指定した向きへ回避する。進めないときも、その場で攻撃をかわす */
export const dashPlayer = (
  player: Player, direction: DirectionValue, enemies: readonly Enemy[], map: GameMap, now: number, walls: Wall[] = []
): DashResult => {
  if (!canDash(player, now)) return { player, didDash: false, isFocused: false, path: [] };

  const path = trimToLanding(traceOpenLine(player, direction, dash.distance[player.playerClass], map, walls), enemies);
  const { x, y } = path[path.length - 1] ?? player;
  const strikes = findImminentStrikes(player, enemies, map, now, walls);
  const moved: Player = {
    ...player,
    x, y, direction,
    dashUntil: now + dash.durationMs,
    evadeUntil: Math.max(player.evadeUntil, now + dash.durationMs),
    dashCooldownUntil: now + dash.cooldownMs[player.playerClass],
  };
  const isFocused = strikes.length > 0;
  return { player: isFocused ? applyFocus(moved, strikes, now) : moved, didDash: true, isFocused, path };
};
