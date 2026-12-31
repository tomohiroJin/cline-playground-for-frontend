import { gameLogic } from './game-logic';
import { gridDomain } from './grid';
import { blockDomain } from './block';
import { CONFIG, SWEEP_LINE_GAPS } from './constants';
import type { BlockData } from './types';
import { createBlock } from '../__tests__/helpers/factories';

describe('gameLogic', () => {
  const makeBlock = createBlock;

  describe('calculatePlayerY', () => {
    test('空グリッドでは最下段を返すこと', () => {
      const grid = gridDomain.create(12, 18);
      expect(gameLogic.calculatePlayerY(grid)).toBe(17);
    });

    test('ブロックがある場合はその上の位置を返すこと', () => {
      const grid = gridDomain.create(12, 18);
      grid[10][5] = 'red';
      expect(gameLogic.calculatePlayerY(grid)).toBe(9);
    });
  });

  describe('isGameOver', () => {
    test('空グリッドではfalseを返すこと', () => {
      const grid = gridDomain.create(12, 18);
      expect(gameLogic.isGameOver(grid)).toBe(false);
    });

    test('dangerLine以下にブロックがある場合trueを返すこと', () => {
      const grid = gridDomain.create(12, 18);
      grid[1][5] = 'red';
      expect(gameLogic.isGameOver(grid)).toBe(true);
    });
  });

  describe('canSpawnBlock', () => {
    test('ブロックが少ない場合trueを返すこと', () => {
      expect(gameLogic.canSpawnBlock([])).toBe(true);
    });

    test('上部に3つ以上のブロックがある場合falseを返すこと', () => {
      const blocks = [
        makeBlock({ id: 'b1', x: 0, y: 0 }),
        makeBlock({ id: 'b2', x: 2, y: 1 }),
        makeBlock({ id: 'b3', x: 4, y: 0 }),
      ];
      expect(gameLogic.canSpawnBlock(blocks)).toBe(false);
    });
  });

  describe('applyVolley', () => {
    const W = 12;
    const H = 18;
    const volley = (blocks: BlockData[], grid = gridDomain.create(W, H), onPowerUp = jest.fn()) =>
      gameLogic.applyVolley(Math.random, blocks, grid, onPowerUp);

    test('各列で一番下のマスだけを撃ち落とし、残りは落下を続けること', () => {
      const result = volley([makeBlock({ x: 3, y: 4, shape: [[1, 1], [1, 1]] })]);
      expect(result.drops.map(({ x, y }) => [x, y])).toEqual([[3, 5], [4, 5]]);
      expect(result.blocks.flatMap(blockDomain.getCells)).toEqual([{ x: 3, y: 4 }, { x: 4, y: 4 }]);
      expect(result.grid[H - 1].filter(Boolean)).toHaveLength(2);
      expect(result.score).toBe(2 * CONFIG.score.block);
    });

    test('硬いブロックは、1発目が殻を割るだけで落ちないこと', () => {
      const result = volley([makeBlock({ x: 8, y: 6, shape: [[1]], hard: true })]);
      expect(result).toMatchObject({ hitCount: 1, drops: [], score: 0 });
      expect(result.blocks).toEqual([expect.objectContaining({ x: 8, y: 6, hard: false })]);
    });

    test('当たったマスのパワーアップが、普通に撃ったときと同じく効くこと', () => {
      const onPowerUp = jest.fn();
      volley(
        [makeBlock({ id: 'a', x: 2, y: 6, shape: [[1]], power: 'slow' }), makeBlock({ id: 'b', x: 8, y: 6, shape: [[1]], power: 'bomb' })],
        undefined,
        onPowerUp
      );
      expect(onPowerUp.mock.calls).toEqual([['slow', 2, 6], ['bomb', 8, 6]]);
    });

    test('画面に見えているマスが無ければ、何にも当たらないこと', () => {
      const above = makeBlock({ id: 'above', x: 5, y: -2, shape: [[1], [1]] });
      const result = volley([above]);
      expect(result.hitCount).toBe(0);
      expect(result.blocks).toEqual([above]);
    });

    test('一番上の行のマスにも当たること', () => {
      expect(volley([makeBlock({ x: 5, y: 0, shape: [[1]] })]).hitCount).toBe(1);
    });

    test('高く積もった列では、赤い線より上に積まずに消し、それだけで負けにしないこと', () => {
      const grid = gridDomain.create(W, H);
      for (let y = CONFIG.dangerLine + 1; y < H; y++) grid[y] = grid[y].map((_, x) => (x < 11 ? 'pile' : null));
      const result = volley([makeBlock({ x: 4, y: 0, shape: [[1, 1]] })], grid);
      expect(result.blocks).toEqual([]);
      expect(gameLogic.isGameOver(result.grid)).toBe(false);
    });
  });

  describe('applyClearBottom', () => {
    test('最下行にブロックがある場合消去すること', () => {
      const grid = gridDomain.create(3, 3);
      grid[2][0] = 'red';
      grid[2][1] = 'red';
      const result = gameLogic.applyClearBottom(grid);
      expect(result.cleared).toBe(true);
    });

    test('最下行が空の場合何もしないこと', () => {
      const grid = gridDomain.create(3, 3);
      const result = gameLogic.applyClearBottom(grid);
      expect(result.cleared).toBe(false);
    });
  });

  describe('applyClearBottom（盤面）', () => {
    test('最下行のセルが空になること', () => {
      const grid = gridDomain.create(3, 3);
      grid[2][0] = 'red';
      grid[2][1] = 'red';
      const result = gameLogic.applyClearBottom(grid);
      expect(result.grid[2]).toEqual([null, null, null]);
    });

    test.each([
      [CONFIG.grid.width - SWEEP_LINE_GAPS, true],
      [CONFIG.grid.width - SWEEP_LINE_GAPS - 1, false],
    ])('%i マス埋まっているとき、1ライン分に数えるかが %s になること', (filled, countsAsLine) => {
      const grid = gridDomain.create(CONFIG.grid.width, 3);
      grid[2] = grid[2].map((_, x) => (x < filled ? 'red' : null));
      expect(gameLogic.applyClearBottom(grid).countsAsLine).toBe(countsAsLine);
    });
  });

  describe('processBlockFalling', () => {
    test('ブロックを1行下に移動させること', () => {
      const grid = gridDomain.create(5, 10);
      const block = makeBlock({ x: 1, y: 3 });
      const { falling, landing } = gameLogic.processBlockFalling([block], grid, 10);
      expect(falling.length).toBe(1);
      expect(falling[0].y).toBe(4);
      expect(landing.length).toBe(0);
    });

    test('底に到達したブロックはlandingに入ること', () => {
      const grid = gridDomain.create(5, 5);
      const block = makeBlock({ x: 0, y: 4 });
      const { falling, landing } = gameLogic.processBlockFalling([block], grid, 5);
      expect(landing.length).toBe(1);
      expect(falling.length).toBe(0);
    });
  });

  describe('getSpawnInterval / getFallSpeed', () => {
    test('初期値を返すこと', () => {
      expect(gameLogic.getSpawnInterval(0, 0)).toBe(CONFIG.timing.spawn.base);
      expect(gameLogic.getFallSpeed(0, 0, false)).toBe(CONFIG.timing.fall.base);
    });

    test('slowモードで倍速になること', () => {
      const normal = gameLogic.getFallSpeed(0, 0, false);
      const slow = gameLogic.getFallSpeed(0, 0, true);
      expect(slow).toBe(normal * 2);
    });

    test('spawnMultiplierでスポーン間隔が変化すること', () => {
      const base = gameLogic.getSpawnInterval(0, 0);
      expect(gameLogic.getSpawnInterval(0, 0, 1.5)).toBe(base * 1.5);
      expect(gameLogic.getSpawnInterval(0, 0, 0.7)).toBeCloseTo(base * 0.7);
    });

    test('fallMultiplierで落下速度が変化すること', () => {
      const base = gameLogic.getFallSpeed(0, 0, false);
      expect(gameLogic.getFallSpeed(0, 0, false, 1.3)).toBeCloseTo(base * 1.3);
      expect(gameLogic.getFallSpeed(0, 0, false, 0.8)).toBeCloseTo(base * 0.8);
    });

    test('slowモードとfallMultiplierが同時に適用されること', () => {
      const base = gameLogic.getFallSpeed(0, 0, false);
      const multiplier = 1.3;
      expect(gameLogic.getFallSpeed(0, 0, true, multiplier)).toBeCloseTo(base * 2 * multiplier);
    });

    test('倍率省略時はデフォルト値1.0が適用されること', () => {
      const withDefault = gameLogic.getSpawnInterval(5, 1);
      const withExplicit = gameLogic.getSpawnInterval(5, 1, 1.0);
      expect(withDefault).toBe(withExplicit);

      const fallDefault = gameLogic.getFallSpeed(5, 1, false);
      const fallExplicit = gameLogic.getFallSpeed(5, 1, false, 1.0);
      expect(fallDefault).toBe(fallExplicit);
    });
  });

  describe('applyLaserColumn', () => {
    /** 列ごとの高さを指定して積んだ、横5×縦8の盤面 */
    const createPile = (heights: number[]) => {
      const grid = gridDomain.create(5, 8);
      heights.forEach((height, x) => {
        for (let i = 1; i <= height; i++) grid[8 - i][x] = 'pile';
      });
      return grid;
    };
    const getHeights = (grid: (string | null)[][]) => grid[0].map((_, x) => 7 - gridDomain.findLandingRow(grid, x));

    test('自機の列の山を上から崩し、一番低い列へ順に移すこと', () => {
      const result = gameLogic.applyLaserColumn(2, [], createPile([1, 1, 6, 0, 1]));
      expect(getHeights(result.grid)).toEqual([2, 2, 2, 2, 1]);
      expect(result.score).toBe(4 * CONFIG.score.block);
    });

    test('マスは消えず、数が変わらないこと', () => {
      const count = (grid: (string | null)[][]) => grid.flat().filter(Boolean).length;
      const grid = createPile([1, 0, 7, 0, 3]);
      const result = gameLogic.applyLaserColumn(2, [], grid);
      expect(result.drops.length).toBeGreaterThan(0);
      expect(count(result.grid)).toBe(count(grid));
    });

    test('今より低い所へ移せるマスが無ければ、何も動かさないこと', () => {
      const grid = createPile([2, 2, 2, 2, 2]);
      expect(gameLogic.applyLaserColumn(2, [], grid)).toEqual({ grid, drops: [], score: 0 });
    });

    test('落下中のブロックと重なる所へは移さないこと', () => {
      const falling = makeBlock({ x: 0, y: 7, shape: [[1]] });
      const { grid } = gameLogic.applyLaserColumn(2, [falling], createPile([0, 0, 2, 1, 1]));
      expect(getHeights(grid)).toEqual([0, 1, 1, 1, 1]);
    });
  });
});
