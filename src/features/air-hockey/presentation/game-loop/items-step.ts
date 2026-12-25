/**
 * アイテムの出現・移動・ゴールに入ったときの効果
 */
import { entityFactory } from '../../domain/entities';
import { applyItemEffect } from '../../domain/items';
import { recordPlayerItem } from '../../domain/match-stats';
import { physics } from '../../domain/physics';
import type { EffectTarget, GameState, Item } from '../../domain/types';
import { processCollisions } from './collisions';
import type { GameLoopContext } from './context';

/** 前に出てから間隔が空いていれば、アイテムを1つ出す */
export const spawnItem = ({ consts, itemPool }: GameLoopContext, game: GameState, now: number): void => {
  if (now - game.lastItemSpawn <= consts.TIMING.ITEM_SPAWN || game.items.length >= consts.RULES.MAX_ITEMS) return;
  const template = itemPool[Math.floor(Math.random() * itemPool.length)];
  game.items.push(entityFactory.createItem(Math.random, template, Math.random() > 0.5, consts));
  game.lastItemSpawn = now;
};

/** 効果を付ける（2v2 では、同じチームのもう1人にも付ける） */
const giveItem = ({ is2v2Mode }: GameLoopContext, game: GameState, item: Item, side: 'player' | 'cpu', now: number): void => {
  const result = applyItemEffect(game, item, side, now);
  if (result.pucks) game.pucks = result.pucks;
  if (result.effects) game.effects = result.effects;
  if (result.flash) game.flash = result.flash;

  const teammate: EffectTarget = side === 'player' ? 'ally' : 'enemy';
  if (!is2v2Mode || !game[teammate]) return;
  // 上で代入したあとの effects をもとに作るので、1人目の効果は失われない
  const teamResult = applyItemEffect(game, item, teammate, now);
  if (teamResult.effects) game.effects = teamResult.effects;
  if (teamResult.flash) game.flash = teamResult.flash;
};

/** アイテムを1フレーム分動かす */
export const updateItems = (loop: GameLoopContext, game: GameState, now: number): void => {
  const { consts, sound, isInBaseGoal } = loop;
  const radius = consts.SIZES.ITEM;
  for (let i = game.items.length - 1; i >= 0; i--) {
    let item = game.items[i];
    item.x += item.vx;
    item.y += item.vy;
    item = physics.applyWallBounce(item, radius, isInBaseGoal, sound.wall, consts);
    item = processCollisions(loop, game, item, radius, now);
    game.items[i] = item;

    if (!isInBaseGoal(item.x)) continue;
    const side = item.y < 5 ? 'cpu' : item.y > consts.CANVAS.HEIGHT - 5 ? 'player' : null;
    if (!side) continue;
    giveItem(loop, game, item, side, now);
    sound.item();
    game.items.splice(i, 1);
    if (side === 'player') {
      recordPlayerItem(loop.refs.statsRef.current, item.id);
    } else {
      loop.refs.statsRef.current.cpuItemsCollected++;
    }
  }
};
