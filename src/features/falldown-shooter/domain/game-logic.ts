// 落ち物シューティング ゲームロジックモジュール

import type { BlockData, BulletData, BulletProcessResult, CellDrop, KnockedCell, PowerType, RandomFn, ShotPreview } from './types';
import { CONFIG, SWEEP_LINE_GAPS } from './constants';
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

  /**
   * 自機の列の山を上から崩し、盤面で一番低い列へ1マスずつ移す。今より低い所へ移せなくなったら止まる。
   * マスは消えないので、ラインの材料は減らない
   */
  applyLaserColumn: (
    colX: number,
    blocks: BlockData[],
    grid: (string | null)[][]
  ): { grid: (string | null)[][]; drops: CellDrop[]; score: number } => {
    const newGrid = gridDomain.clone(grid);
    const fallingCells = new Set(blocks.flatMap(blockDomain.getCells).map(c => `${c.x},${c.y}`));
    const drops: CellDrop[] = [];

    for (let y = gridDomain.findLandingRow(newGrid, colX) + 1; y < newGrid.length; y++) {
      const color = newGrid[y][colX];
      if (!color) continue;
      const [lowest] = newGrid[0]
        .map((_, toX) => ({ toX, toY: gridDomain.findLandingRow(newGrid, toX) }))
        .filter(({ toX, toY }) => toX !== colX && toY > y && !fallingCells.has(`${toX},${toY}`))
        .sort((a, b) => b.toY - a.toY || Math.abs(a.toX - colX) - Math.abs(b.toX - colX));
      if (!lowest) break;
      newGrid[y][colX] = null;
      newGrid[lowest.toY][lowest.toX] = color;
      drops.push({ x: colX, y, color, ...lowest });
    }

    return { grid: newGrid, drops, score: drops.length * CONFIG.score.block };
  },

  /**
   * 全部の列へ同時に1発ずつ撃つ。各列で一番下の落下中のマスに当たり、低い列へ落ちる（硬い殻は割れるだけ）。
   * 積もりすぎて負けないよう、赤い線より上には積まずに消す
   */
  applyVolley: (
    random: RandomFn,
    blocks: BlockData[],
    grid: (string | null)[][],
    onPowerUp: (type: PowerType, x: number, y: number) => void
  ) => {
    const lowest = new Map<number, number>();
    blocks.flatMap(blockDomain.getCells).forEach(({ x, y }) => {
      if (y >= 0 && y > (lowest.get(x) ?? -1)) lowest.set(x, y);
    });
    const bullets = [...lowest]
      .sort(([, a], [, b]) => b - a)
      .map(([x, y]) => bulletDomain.create(random, x, y, 0, 0));
    const shot = gameLogic.processBullets(random, bullets, blocks, grid, grid[0].length, grid.length, onPowerUp);
    shot.pendingBombs.forEach(({ x, y }) => onPowerUp('bomb', x, y));
    return {
      blocks: shot.blocks,
      ...gameLogic.dropCells(shot.knocked, shot.blocks, shot.grid, CONFIG.dangerLine + 1),
      hitCount: shot.hitCount,
      score: shot.score,
    };
  },

  /** 最下段を消して、上の段を1つずつ下げる。あと少しで揃う段なら1ライン分として数える。最下段が空なら何もしない */
  applyClearBottom: (grid: (string | null)[][]) => {
    const bottomRow = grid.length - 1;
    const cells = grid[bottomRow].filter(c => c !== null).length;
    const cleared = cells > 0;
    return {
      grid: cleared ? gridDomain.clearRow(grid, bottomRow) : grid,
      cleared,
      countsAsLine: grid[bottomRow].length - cells <= SWEEP_LINE_GAPS,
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
