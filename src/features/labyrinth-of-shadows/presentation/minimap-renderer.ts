import { HIDE_SPOT_COLOR } from './hide-spot-color';
import type { Entity, Item, Enemy, NoteSpot, PlacedTool } from '../domain/types';

// ==================== MINIMAP DATA ====================
export interface MinimapData {
  maze: number[][];
  player: Entity;
  exit: Entity;
  hideSpots: readonly Entity[];
  items: Item[];
  notes?: readonly NoteSpot[];
  /** 床に置いた道具 */
  placed?: readonly PlacedTool[];
  /** 影に疑われた隠れ場所 */
  suspectedSpot?: Entity;
  enemies: Enemy[];
  keys: number;
  reqKeys: number;
  explored: Record<string, boolean>;
  time: number;
  /** 地図効果中か（true の間は未探索セルの敵も表示する） */
  enemyReveal: boolean;
}

const CELL = 4;

// ==================== MINIMAP RENDERER ====================
export const minimapRenderer = {
  render(ctx: CanvasRenderingContext2D, data: MinimapData) {
    const { maze, player, exit, hideSpots, items, enemies, keys, reqKeys, explored, time } = data;
    const size = maze.length;
    const w = size * CELL;
    const h = size * CELL;

    ctx.clearRect(0, 0, w, h);

    // 迷路グリッド描画
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const isExplored = explored[`${x},${y}`];
        // 広間の像も通れないので、壁と同じに塗る
        const isWall = maze[y][x] !== 0;
        ctx.globalAlpha = isExplored ? 1 : 0.25;
        ctx.fillStyle = isWall ? '#333' : isExplored ? '#1a1a2e' : '#0a0a15';
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
    ctx.globalAlpha = 1;

    // 隠れ場所描画（丸いアイテムと見分けられるよう四角にする）
    for (const spot of hideSpots) {
      const { x, y } = spot;
      ctx.fillStyle = spot === data.suspectedSpot ? '#ff4a38' : HIDE_SPOT_COLOR;
      const [cx, cy] = [Math.floor(x), Math.floor(y)];
      if (explored[`${cx},${cy}`] || spot === data.suspectedSpot) ctx.fillRect(cx * CELL, cy * CELL, CELL, CELL);
    }

    // アイテム描画
    for (const item of items) {
      if (item.got || !explored[`${item.x},${item.y}`]) continue;
      ctx.beginPath();
      ctx.arc(item.x * CELL + CELL / 2, item.y * CELL + CELL / 2, CELL / 2, 0, Math.PI * 2);
      ctx.fillStyle = item.type === 'key' ? '#ffdd00' : item.type === 'trap' ? '#ff8844' : '#88ffcc';
      ctx.fill();
    }

    // 手記描画（紙に見えるよう、縦長の四角にする）。寄り道を選べるよう、最初から場所を見せる
    ctx.fillStyle = '#e8d6a8';
    for (const { x, y, got } of data.notes ?? []) {
      if (!got) ctx.fillRect(x * CELL + 1, y * CELL, CELL - 2, CELL);
    }

    // 置いた道具描画。蝋燭は隠れ場所と同じ色にする
    for (const { x, y, type } of data.placed ?? []) {
      ctx.fillStyle = type === 'candle' ? HIDE_SPOT_COLOR : type === 'ward' ? '#ff7a5c' : '#e8c06a';
      ctx.fillRect(x * CELL - 1, y * CELL - 1, CELL - 1, CELL - 1);
    }

    // 出口描画
    ctx.fillStyle = keys >= reqKeys ? '#44ff88' : '#666';
    ctx.fillRect(exit.x * CELL - CELL / 2, exit.y * CELL - CELL / 2, CELL + 2, CELL + 2);

    // 敵描画（パルスアニメーション付き）。
    // 索敵の主役は !/? マーカーと立体音響のため、通常時は探索済みセルにいる敵のみ表示。
    // 地図効果中（enemyReveal）は全敵を表示して索敵ツールとして機能させる
    const pulse = 0.5 + Math.sin(time * 6) * 0.5;
    for (const e of enemies) {
      if (!e.active) continue;
      // 跳んでくる先の歪みは、行ったことのない所でも見せる
      if (e.warp) {
        ctx.beginPath();
        ctx.arc(e.warp.x * CELL, e.warp.y * CELL, CELL + pulse * 2, 0, Math.PI * 2);
        ctx.strokeStyle = '#f06bff';
        ctx.stroke();
      }
      if (!data.enemyReveal && !explored[`${Math.floor(e.x)},${Math.floor(e.y)}`]) continue;
      ctx.beginPath();
      ctx.arc(e.x * CELL, e.y * CELL, CELL / 2 + pulse, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 0, 68, ${0.7 + pulse * 0.3})`;
      ctx.fill();
    }

    // プレイヤー描画
    ctx.beginPath();
    ctx.arc(player.x * CELL, player.y * CELL, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#60a5fa';
    ctx.fill();
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.shadowBlur = 0;
  },
};
