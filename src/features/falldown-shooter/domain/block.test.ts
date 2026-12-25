import { blockDomain } from './block';
import { gridDomain } from './grid';
import { createBlock } from '../__tests__/helpers/factories';

describe('blockDomain', () => {
  // ブロックテスト用のデフォルトshapeを横2マスに設定
  const makeBlock = (overrides: Partial<Parameters<typeof createBlock>[0]> = {}) =>
    createBlock({ shape: [[1, 1]], ...overrides });

  describe('getCells', () => {
    test('ブロックのセル座標を返すこと', () => {
      const block = makeBlock({ x: 2, y: 3, shape: [[1, 1]] });
      const cells = blockDomain.getCells(block);
      expect(cells).toEqual([
        { x: 2, y: 3 },
        { x: 3, y: 3 },
      ]);
    });

    test('L字型ブロックのセル座標を返すこと', () => {
      const block = makeBlock({
        x: 0,
        y: 0,
        shape: [
          [1, 0],
          [1, 1],
        ],
      });
      const cells = blockDomain.getCells(block);
      expect(cells).toEqual([
        { x: 0, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ]);
    });
  });

  describe('getFutureCells', () => {
    test('指定した行数だけ先の落下先を含めて返すこと', () => {
      const block = makeBlock({ x: 0, y: 0, shape: [[1]] });
      expect(blockDomain.getFutureCells(block, 2)).toEqual([
        { x: 0, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: 2 },
      ]);
    });
  });

  describe('toSingleCells', () => {
    test('ブロックを単一セルに分解すること', () => {
      const block = makeBlock({ x: 1, y: 2, shape: [[1, 1]], power: 'triple' });
      const singles = blockDomain.toSingleCells(Math.random, block);
      expect(singles.length).toBe(2);
      expect(singles[0].shape).toEqual([[1]]);
      expect(singles[0].power).toBe('triple');
      expect(singles[1].power).toBeNull();
    });
  });

  describe('create', () => {
    test('有効なブロックを生成すること', () => {
      const block = blockDomain.create(Math.random, 12);
      expect(block.x).toBeGreaterThanOrEqual(0);
      expect(block.y).toBeLessThan(0);
      expect(block.shape.length).toBeGreaterThan(0);
      expect(block.color).toBeTruthy();
      expect(block.id).toBeTruthy();
    });
  });

  describe('create（既存ブロックあり）', () => {
    test('既存ブロックの落下先と重ならない位置に生成すること', () => {
      const existing = makeBlock({ id: 'b1', x: 5, y: -2, shape: [[1, 1, 1]] });
      const block = blockDomain.create(Math.random, 12, [existing], 0);
      const occupied = blockDomain.getFutureCells(existing).map(c => `${c.x},${c.y}`);
      const future = blockDomain.getFutureCells(block).map(c => `${c.x},${c.y}`);
      expect(future.filter(key => occupied.includes(key))).toEqual([]);
    });
  });

  describe('canMoveTo', () => {
    test('空きスペースに移動できること', () => {
      const grid = gridDomain.create(5, 5);
      const block = makeBlock({ x: 0, y: 0, shape: [[1, 1]] });
      expect(blockDomain.canMoveTo(block, 1, grid, 5, [])).toBe(true);
    });

    test('グリッドのセルがある位置に移動できないこと', () => {
      const grid = gridDomain.create(5, 5);
      grid[2][0] = 'red';
      const block = makeBlock({ x: 0, y: 0, shape: [[1]] });
      expect(blockDomain.canMoveTo(block, 2, grid, 5, [])).toBe(false);
    });

    test('グリッドの底を超えて移動できないこと', () => {
      const grid = gridDomain.create(5, 5);
      const block = makeBlock({ x: 0, y: 4, shape: [[1]] });
      expect(blockDomain.canMoveTo(block, 5, grid, 5, [])).toBe(false);
    });

    test('他のブロックがある位置に移動できないこと', () => {
      const grid = gridDomain.create(5, 5);
      const block = makeBlock({ id: 'a', x: 0, y: 0, shape: [[1]] });
      const other = makeBlock({ id: 'b', x: 0, y: 2, shape: [[1]] });
      expect(blockDomain.canMoveTo(block, 2, grid, 5, [other])).toBe(false);
    });
  });

  describe('placeOnGrid', () => {
    test('ブロックをグリッドに配置すること', () => {
      const grid = gridDomain.create(5, 5);
      const block = makeBlock({ x: 1, y: 3, shape: [[1, 1]], color: '#FF0000' });
      const result = blockDomain.placeOnGrid([block], grid);
      expect(result[3][1]).toBe('#FF0000');
      expect(result[3][2]).toBe('#FF0000');
    });
  });
});
