// 撃つ前に見せる落ちる先が、実際に撃った結果と一致するかのテスト

import { createBlock, createBullet, createGrid } from '../__tests__/helpers/factories';
import { createSeededRandom } from '../../../tests/seeded-random';
import { blockDomain } from './block';
import { CONFIG } from './constants';
import { gameLogic } from './game-logic';
import { gridDomain } from './grid';
import type { BlockData, CellDrop } from './types';

const { width: W, height: H } = CONFIG.grid;
type Grid = (string | null)[][];

/** 盤面を止めたまま、playerX から撃った弾が当たるまで進め、実際に落ちた結果を返す */
const shoot = (playerX: number, playerY: number, blocks: BlockData[], grid: Grid) => {
  let bullets = [createBullet({ x: playerX, y: playerY - 1 })];
  while (bullets.length) {
    const shot = gameLogic.processBullets(() => 0, bullets, blocks, grid, W, H, jest.fn());
    if (shot.hitCount) {
      const { drops, grid: landed } = gameLogic.dropCells(shot.knocked, shot.blocks, shot.grid);
      return { drop: drops[0] ?? null, cleared: gridDomain.clearFullLines(landed).cleared };
    }
    bullets = shot.bullets;
  }
  return null;
};

/** 高さがばらばらの山と、いろいろな高さに落下中のブロックがある盤面 */
const createRandomBoard = (seed: number) => {
  const random = createSeededRandom(seed);
  const grid = createGrid(W, H);
  for (let x = 0; x < W; x++) {
    const height = Math.floor(random() * 5);
    for (let i = 1; i <= height; i++) grid[H - i][x] = 'pile';
  }
  // 残り1マスで揃う行を混ぜる
  if (seed % 2) grid[H - 1] = grid[H - 1].map((_, x) => (x === seed % W ? null : 'pile'));
  const blocks: BlockData[] = [];
  for (let i = 0; i < 5; i++) {
    const created = blockDomain.create(random, W, blocks, 0, 0.2);
    const block = { ...created, id: `b${i}`, y: Math.floor(random() * 10) };
    if (blockDomain.canMoveTo(block, block.y, grid, H, blocks)) blocks.push(block);
  }
  return { grid, blocks, playerY: gameLogic.calculatePlayerY(grid) };
};

describe('gameLogic.previewShot', () => {
  test('影の位置と揃うかどうかが、200通りの盤面の全列で、実際に撃った結果と一致すること', () => {
    const seen = { drop: 0, side: 0, line: 0, shell: 0, none: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const { grid, blocks, playerY } = createRandomBoard(seed);
      for (let x = 0; x < W; x++) {
        const preview = gameLogic.previewShot(x, playerY, blocks, grid);
        const actual = shoot(x, playerY, blocks, grid);
        expect(preview && { drop: preview.drop, clearsLine: preview.clearsLine }).toEqual(
          actual && { drop: actual.drop, clearsLine: actual.cleared > 0 }
        );
        const drop: CellDrop | null = preview?.drop ?? null;
        if (!preview) seen.none++;
        else if (!drop) seen.shell++;
        else seen.drop++;
        if (drop && drop.toX !== x) seen.side++;
        if (preview?.clearsLine) seen.line++;
      }
    }
    // 比べた中に、横へ落ちる・揃う・硬い殻・当たらない の全部が入っている
    Object.values(seen).forEach(count => expect(count).toBeGreaterThan(20));
  });

  test('次に当たるマスは、自機の列で一番下のマスであること', () => {
    const blocks = [createBlock({ id: 'far', x: 5, y: 3 }), createBlock({ id: 'near', x: 5, y: 8 })];
    expect(gameLogic.previewShot(5, 16, blocks, createGrid())?.target).toEqual({ x: 5, y: 8 });
    expect(gameLogic.previewShot(4, 16, blocks, createGrid())).toBeNull();
  });

  test('一番上の行と、自機のすぐ上のマスも読めること', () => {
    expect(gameLogic.previewShot(5, 16, [createBlock({ x: 5, y: 0 })], createGrid())?.target).toEqual({ x: 5, y: 0 });
    expect(gameLogic.previewShot(5, 16, [createBlock({ x: 5, y: 15 })], createGrid())?.target).toEqual({ x: 5, y: 15 });
  });

  test('画面の外にあるマスと、自機より下のマスは狙いにしないこと', () => {
    const blocks = [createBlock({ x: 5, y: -1 }), createBlock({ id: 'below', x: 5, y: 17 })];
    expect(gameLogic.previewShot(5, 16, blocks, createGrid())).toBeNull();
  });

  test('硬い殻のブロックは、狙いだけを返して落ちる先は返さないこと', () => {
    const preview = gameLogic.previewShot(5, 16, [createBlock({ x: 5, y: 8, hard: true })], createGrid());
    expect(preview).toEqual({ target: { x: 5, y: 8 }, drop: null, clearsLine: false });
  });
});
