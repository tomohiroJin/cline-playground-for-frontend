/**
 * マスに着いたときの、品の取得と罠を解決するユースケース
 *
 * 動いた瞬間と、ゲームの更新（200msごと）の両方から呼ぶ。動いた瞬間にも見るのは、
 * 1マスの移動が更新より速く、次の更新を待つと走り抜けた品を拾えないため。
 */
import { RandomProvider } from '../../domain/ports/random-provider';
import { Trap } from '../../domain/types/gimmicks';
import { Item } from '../../domain/types/items';
import { Player } from '../../domain/types/player';
import { GameMap, Position } from '../../domain/types/world';
import { GameTickEffect, TickDisplayEffect, TickSoundEffect } from '../engine/tick-game-state';
import { ItemPickupEffectEvent, resolveItemPickupEffects } from './resolve-item-pickup-effects';
import { resolveTraps } from './resolve-traps';

export interface ResolveArrivalInput {
  player: Player;
  /** 止まらずに通り抜けたマス（回避・影走り）。品は拾うが、罠は飛び越える */
  passed?: readonly Position[];
  items: Item[];
  traps: Trap[];
  map: GameMap;
  pendingLevelPoints: number;
  maxLevel: number;
  currentTime: number;
  invincibleDuration: number;
  random: RandomProvider;
}

export interface ResolveArrivalResult {
  player: Player;
  items: Item[];
  traps: Trap[];
  pendingLevelPoints: number;
  effects: GameTickEffect[];
}

const toPickupEffect = ({ effectType, healed, itemId }: ItemPickupEffectEvent, items: readonly Item[]): GameTickEffect => ({
  kind: 'sound',
  type: effectType === 'key' ? TickSoundEffect.KEY_PICKUP : healed ? TickSoundEffect.HEAL : TickSoundEffect.ITEM_PICKUP,
  itemType: items.find(({ id }) => id === itemId)?.type,
});

export const resolveArrival = (
  input: ResolveArrivalInput, pickUp: typeof resolveItemPickupEffects = resolveItemPickupEffects
): ResolveArrivalResult => {
  const { traps, map, currentTime, invincibleDuration, random, maxLevel } = input;
  let { player, items, pendingLevelPoints } = input;
  const effects: GameTickEffect[] = [];
  // 倒れた後に薬の上へ来ても、起き上がらない
  if (player.hp <= 0) return { player, items, traps, pendingLevelPoints, effects };

  const { x, y } = player;
  for (const tile of [...(input.passed ?? []), { x, y }]) {
    const picked = pickUp({ player: { ...player, ...tile }, items });
    effects.push(...picked.events.map(event => toPickupEffect(event, items)));
    player = { ...picked.player, x, y };
    items = picked.remainingItems;
    if (picked.triggerLevelUp && player.level + pendingLevelPoints < maxLevel) {
      pendingLevelPoints += 1;
      effects.push({ kind: 'sound', type: TickSoundEffect.LEVEL_UP });
    }
    if (picked.triggerMapReveal) effects.push({ kind: 'display', type: TickDisplayEffect.MAP_REVEALED });
  }

  const trapped = resolveTraps({ player, traps, currentTime, invincibleDuration, map, random });
  return {
    player: trapped.player, items, traps: trapped.traps, pendingLevelPoints,
    effects: [...effects, ...trapped.effects],
  };
};
