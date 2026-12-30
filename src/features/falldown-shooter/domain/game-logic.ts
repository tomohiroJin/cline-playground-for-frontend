// 落ち物シューティング ゲームロジックモジュール

import type { BlockData, BulletData, BulletProcessResult, CellDrop, KnockedCell, PowerType, RandomFn, ShotPreview } from './types';
import { CONFIG } from './constants';
import { calcTiming } from './utils';
import { gridDomain } from './grid';
import { blockDomain } from './block';
import { bulletDomain } from './bullet';
import { collisionDomain } from './collision';
import { stageDomain } from './stage';

export const gameLogic = {
  processBullets: (
    random: RandomFn,
    bullets: BulletData[],
    blocks: BlockData[],
    grid: (string | null)[][],
    width: number,
    height: number,
    onPowerUp: (type: PowerType, x: number, y: number) => void
  ): BulletProcessResult => {
    const result: BulletProcessResult = {
      bullets: [],
      blocks: [...blocks],
      grid: gridDomain.clone(grid),
      score: 0,
      hitCount: 0,
      pendingBombs: [],
      knocked: [],
    };

    bullets.forEach(bullet => {
      const moved = bulletDomain.move(bullet);
      if (!bulletDomain.isValid(moved, width, height)) return;

      const positions = [`${bullet.x},${bullet.y}`, `${moved.x},${moved.y}`];
      let hit = false;

      for (const pos of positions) {
        // 1マス目に当たるとブロックが分解されて ID が変わるので、マスごとに作り直す
        const target = collisionDomain.buildMap(result.blocks, result.grid).get(pos);
        if (!target) continue;

        hit = true;
        const hardIdx = result.blocks.findIndex(b => b.hard && b.id === target.blockId);
        if (hardIdx >= 0) {
          // 殻が割れるだけで、マスは落ちない
          result.hitCount++;
          result.blocks[hardIdx] = { ...result.blocks[hardIdx], hard: false };
          if (!bullet.pierce) break;
          hit = false;
          continue;
        }
        result.score += CONFIG.score.block;
        result.hitCount++;

        if (target.power) {
          if (target.power === 'bomb') {
            result.pendingBombs.push({ x: target.x, y: target.y });
          } else {
            onPowerUp(target.power, target.x, target.y);
          }
        }

        if (target.type === 'block' && target.blockId) {
          const idx = result.blocks.findIndex(b => b.id === target.blockId);
          if (idx >= 0) {
            const cells = blockDomain.toSingleCells(random, result.blocks[idx]).filter(
              c => !(c.x === target.x && c.y === target.y)
            );
            result.knocked.push({ x: target.x, y: target.y, color: result.blocks[idx].color });
            result.blocks.splice(idx, 1, ...cells);
          }
        } else {
          result.grid[target.y][target.x] = null;
        }

        if (!bullet.pierce) break;
        hit = false;
      }

      if (!hit) result.bullets.push(moved);
    });

    return result;
  },

  /**
   * 撃ち落としたマスを、真下と両隣のうち一番低い列へ落とす（同じ高さなら真下、左、右の順）。
   * 撃った高さより上へは動かない。行き先が無いマスは消える。topRow を渡すと、それより上の行には積まない
   */
  dropCells: (
    knocked: KnockedCell[],
    blocks: BlockData[],
    grid: (string | null)[][],
    topRow: number = 0
  ): { grid: (string | null)[][]; drops: CellDrop[] } => {
    const newGrid = gridDomain.clone(grid);
    const fallingCells = new Set(blocks.flatMap(blockDomain.getCells).map(c => `${c.x},${c.y}`));
    const drops: CellDrop[] = [];

    knocked.forEach(cell => {
      let best: CellDrop | null = null;
      for (const toX of [cell.x, cell.x - 1, cell.x + 1]) {
        if (toX < 0 || toX >= newGrid[0].length) continue;
        const toY = gridDomain.findLandingRow(newGrid, toX);
        if (toY < Math.max(cell.y, topRow) || fallingCells.has(`${toX},${toY}`)) continue;
        if (!best || toY > best.toY) best = { ...cell, toX, toY };
      }
      if (!best) return;
      newGrid[best.toY][best.toX] = cell.color;
      drops.push(best);
    });

    return { grid: newGrid, drops };
  },

  /**
   * いま真上へ撃つと、どのマスに当たってどこへ落ちるかを求める。当たるマスが無ければ null。
   * 規則を二重に持たないよう、当たる直前の弾を processBullets と dropCells にそのまま通す
   */
  previewShot: (
    playerX: number,
    playerY: number,
    blocks: BlockData[],
    grid: (string | null)[][]
  ): ShotPreview | null => {
    const map = collisionDomain.buildMap(blocks, grid);
    let y = playerY - 1;
    while (y >= 0 && !map.has(`${playerX},${y}`)) y--;
    if (y < 0) return null;

    // 弾は今いるマスと次のマスに当たるので、狙いの1つ手前（撃つ位置より下にはしない）から進める
    const bullet = { id: 'preview', x: playerX, y: Math.min(y + 1, playerY - 1), dx: 0, dy: -1, pierce: false };
    const shot = gameLogic.processBullets(() => 0, [bullet], blocks, grid, grid[0].length, grid.length, () => undefined);
    const { grid: landed, drops } = gameLogic.dropCells(shot.knocked, shot.blocks, shot.grid);
    return {
      target: { x: playerX, y },
      drop: drops[0] ?? null,
      clearsLine: gridDomain.clearFullLines(landed).cleared > 0,
    };
  },

  applyExplosion: (
    random: RandomFn,
    cx: number,
    cy: number,
    blocks: BlockData[],
    grid: (string | null)[][],
    width: number,
    height: number
  ) => {
    const area = collisionDomain.getArea3x3(cx, cy, width, height);
    const newBlocks = [...blocks];
    const newGrid = gridDomain.clone(grid);
    let score = 0;

    area.forEach(({ x, y }) => {
      if (newGrid[y]?.[x]) {
        newGrid[y][x] = null;
        score += CONFIG.score.block;
      }

      for (let i = newBlocks.length - 1; i >= 0; i--) {
        const block = newBlocks[i];
        if (blockDomain.getCells(block).some(c => c.x === x && c.y === y)) {
          const remaining = blockDomain.toSingleCells(random, block).filter(c => !(c.x === x && c.y === y));
          newBlocks.splice(i, 1, ...remaining);
          score += CONFIG.score.block;
        }
      }
    });

    return { blocks: newBlocks, grid: newGrid, score };
  },

  applyLaserColumn: (
    random: RandomFn,
    colX: number,
    blocks: BlockData[],
    grid: (string | null)[][]
  ) => {
    const { grid: clearedGrid, score: gridScore } = gridDomain.clearColumn(grid, colX);
    const newBlocks = [...blocks];
    let score = gridScore;

    for (let i = newBlocks.length - 1; i >= 0; i--) {
      const block = newBlocks[i];
      const hitCells = blockDomain.getCells(block).filter(c => c.x === colX);

      if (hitCells.length > 0) {
        const remaining = blockDomain.toSingleCells(random, block).filter(c => c.x !== colX);
        newBlocks.splice(i, 1, ...remaining);
        score += hitCells.length * CONFIG.score.block;
      }
    }

    return { blocks: newBlocks, grid: clearedGrid, score };
  },

  /**
   * 画面に見えている落下中のマスを全部、下のものから順に低い列へ落とす。
   * 積もりすぎて負けないよう、赤い線より上には積まずに消す
   */
  applyBlastAll: (blocks: BlockData[], grid: (string | null)[][]) => {
    const isVisible = (block: BlockData) => blockDomain.getCells(block).some(c => c.y >= 0);
    const waiting = blocks.filter(b => !isVisible(b));
    const knocked = blocks
      .filter(isVisible)
      .flatMap(b => blockDomain.getCells(b).map(c => ({ ...c, color: b.color })))
      .sort((a, b) => b.y - a.y);
    return {
      blocks: waiting,
      ...gameLogic.dropCells(knocked, waiting, grid, CONFIG.dangerLine + 1),
      score: knocked.length * CONFIG.score.block,
    };
  },

  /** 最下段を消して、上の段を1つずつ下げる。最下段が空なら何もしない */
  applyClearBottom: (grid: (string | null)[][]) => {
    const bottomRow = grid.length - 1;
    const cells = grid[bottomRow].filter(c => c !== null).length;
    const cleared = cells > 0;
    return {
      grid: cleared ? gridDomain.clearRow(grid, bottomRow) : grid,
      cleared,
      score: cells * CONFIG.score.block,
    };
  },

  processBlockFalling: (blocks: BlockData[], grid: (string | null)[][], height: number) => {
    const sorted = [...blocks].sort((a, b) => b.y + b.shape.length - (a.y + a.shape.length));
    const falling: BlockData[] = [];
    const landing: BlockData[] = [];

    sorted.forEach(block => {
      const nextY = block.y + 1;
      const canMove = blockDomain.canMoveTo(block, nextY, grid, height, [...landing, ...falling]);

      if (canMove) {
        falling.push({ ...block, y: nextY });
      } else {
        landing.push(block);
      }
    });

    return { falling, landing };
  },

  calculatePlayerY: (grid: (string | null)[][]): number =>
    Math.max(CONFIG.dangerLine, gridDomain.findHighestRow(grid) - 1),

  isGameOver: (grid: (string | null)[][]): boolean => {
    for (let y = 0; y <= CONFIG.dangerLine; y++) {
      if (grid[y]?.some(cell => cell !== null)) return true;
    }
    return false;
  },

  canSpawnBlock: (existingBlocks: BlockData[]): boolean => {
    const blocksNearTop = existingBlocks.filter(block => {
      const cells = blockDomain.getCells(block);
      return cells.some(cell => cell.y < 2);
    });
    return blocksNearTop.length < 3;
  },

  getSpawnInterval: (time: number, stage: number, spawnMultiplier = 1.0): number =>
    calcTiming(CONFIG.timing.spawn, time, stage) * stageDomain.getSpawnScale(stage) * spawnMultiplier,
  getFallSpeed: (time: number, stage: number, slow: boolean, fallMultiplier = 1.0): number =>
    calcTiming(CONFIG.timing.fall, time, stage) * (slow ? 2 : 1) * fallMultiplier,
};
