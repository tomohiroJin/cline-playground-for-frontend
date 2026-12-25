import type { ItemType, MatchStats } from './types';

/** プレイヤーが負けていた最大の点差を残す（実績「大逆転」の材料） */
export const recordDeficit = (stats: MatchStats, scores: { p: number; c: number }): void => {
  stats.maxDeficit = Math.max(stats.maxDeficit, scores.c - scores.p);
};

/** プレイヤーが取ったアイテムの数と種類を残す（実績「アイテムコレクター」の材料） */
export const recordPlayerItem = (stats: MatchStats, type: ItemType): void => {
  stats.playerItemsCollected++;
  if (!stats.playerItemTypes.includes(type)) {
    stats.playerItemTypes = [...stats.playerItemTypes, type];
  }
};
