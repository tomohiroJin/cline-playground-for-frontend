import { gameLogic } from './game-logic';
import { gridDomain } from './grid';
import { CONFIG } from './constants';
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

  describe('applyBlastAll', () => {
    const W = 12;
    const H = 18;

    test('落下中のマスを全部、低い列へ落とし、マス数ぶんの点を返すこと', () => {
      const blocks = [
        makeBlock({ id: 'b1', x: 3, y: 4, shape: [[1, 1]] }),
        makeBlock({ id: 'b2', x: 8, y: 6, shape: [[1]], hard: true }),
      ];
      const result = gameLogic.applyBlastAll(blocks, gridDomain.create(W, H));
      expect(result.blocks).toEqual([]);
      expect(result.score).toBe(30); // 3 cells * 10 points
      expect(result.drops).toHaveLength(3);
      expect(result.grid[H - 1].filter(Boolean)).toHaveLength(3);
    });

    test('下のマスから順に落とし、穴を埋めてラインを揃えられること', () => {
      const grid = gridDomain.create(W, H);
      grid[H - 1] = grid[H - 1].map((_, x) => (x === 5 ? null : 'pile'));
      const result = gameLogic.applyBlastAll([makeBlock({ x: 5, y: 4, shape: [[1], [1]] })], grid);
      expect(gridDomain.clearFullLines(result.grid).cleared).toBe(1);
    });

    test('まだ画面に出ていないブロックは、そのまま残すこと', () => {
      const above = makeBlock({ id: 'above', x: 5, y: -2, shape: [[1], [1]] });
      const result = gameLogic.applyBlastAll([above], gridDomain.create(W, H));
      expect(result.blocks).toEqual([above]);
      expect(result.drops).toEqual([]);
    });

    test('高く積もった列では、赤い線より上に積まずに消し、それだけで負けにしないこと', () => {
      const grid = gridDomain.create(W, H);
      for (let y = CONFIG.dangerLine + 1; y < H; y++) grid[y] = grid[y].map((_, x) => (x < 11 ? 'pile' : null));
      const result = gameLogic.applyBlastAll([makeBlock({ x: 4, y: 0, shape: [[1, 1]] })], grid);
      expect(result.blocks).toEqual([]);
      expect(result.score).toBe(20);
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
    test('指定列のグリッドとブロックを消去すること', () => {
      const grid = gridDomain.create(5, 5);
      grid[3][2] = 'red';
      grid[4][2] = 'blue';
      const block = makeBlock({ id: 'b1', x: 2, y: 1, shape: [[1]] });
      const result = gameLogic.applyLaserColumn(Math.random, 2, [block], grid);
      expect(result.grid[3][2]).toBeNull();
      expect(result.grid[4][2]).toBeNull();
      expect(result.score).toBeGreaterThan(0);
    });

    test('グリッドだけを消した場合はセル数分のスコアになること', () => {
      const grid = gridDomain.create(5, 5);
      grid[3][2] = 'red';
      grid[4][2] = 'blue';
      expect(gameLogic.applyLaserColumn(Math.random, 2, [], grid).score).toBe(CONFIG.score.block * 2);
    });

    test('指定列の落下中ブロックを消してスコアを返すこと', () => {
      const block = makeBlock({ id: 'b1', x: 2, y: 1, shape: [[1]] });
      const result = gameLogic.applyLaserColumn(Math.random, 2, [block], gridDomain.create(5, 5));
      expect(result.blocks).toEqual([]);
      expect(result.score).toBe(CONFIG.score.block);
    });
  });
});
