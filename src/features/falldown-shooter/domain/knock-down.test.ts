// 撃ち落とし（撃ったマスが低い列へ落ちる）のテスト

import { gameLogic } from './game-logic';
import { createBlock, createBullet, createGrid } from '../__tests__/helpers/factories';

const W = 12;
const H = 18;

/** 列ごとの高さを指定して積んだグリッドを作る */
const createPile = (heights: Record<number, number>) => {
  const grid = createGrid(W, H);
  Object.entries(heights).forEach(([x, height]) => {
    for (let i = 1; i <= height; i++) grid[H - i][Number(x)] = 'pile';
  });
  return grid;
};

const shot = (x: number, y: number) => ({ x, y, color: 'red' });

describe('processBullets が返す撃ち落としたマス', () => {
  const shoot = (blocks = [createBlock({ x: 5, y: 9 })], grid = createGrid(W, H)) =>
    gameLogic.processBullets(Math.random, [createBullet({ x: 5, y: 10 })], blocks, grid, W, H, jest.fn());

  test('落下中のブロックのマスは、撃ち落としたマスとして返ること', () => {
    expect(shoot().knocked).toEqual([{ x: 5, y: 9, color: '#FF0000' }]);
  });

  test('積もったマスは削られるだけで、撃ち落としにはならないこと', () => {
    const grid = createGrid(W, H);
    grid[9][5] = 'pile';
    const result = shoot([], grid);
    expect(result.knocked).toEqual([]);
    expect(result.grid[9][5]).toBeNull();
  });
});

describe('gameLogic.dropCells', () => {
  test('周りと高さが同じなら、真下の床へ落ちること', () => {
    const { grid, drops } = gameLogic.dropCells([shot(5, 4)], [], createGrid(W, H));
    expect(grid[17][5]).toBe('red');
    expect(drops).toEqual([{ x: 5, y: 4, toX: 5, toY: 17, color: 'red' }]);
  });

  test.each([
    ['左', { 5: 2, 4: 0, 6: 1 }, 4, 17],
    ['右', { 5: 2, 4: 2, 6: 1 }, 6, 16],
    ['真下', { 5: 1, 4: 1, 6: 1 }, 5, 16],
  ])('真下と両隣のうち、一番低い列（%s）へ落ちること', (_, heights, toX, toY) => {
    const { grid } = gameLogic.dropCells([shot(5, 4)], [], createPile(heights));
    expect(grid[toY][toX]).toBe('red');
  });

  test('盤面の端では、外の列を選ばないこと', () => {
    const { grid } = gameLogic.dropCells([shot(0, 4)], [], createPile({ 0: 1 }));
    expect(grid[17][1]).toBe('red');
  });

  test('覆われた穴には入らず、列の一番上に載ること', () => {
    const grid = createPile({ 4: 3, 6: 3 });
    grid[16][5] = 'roof';
    const result = gameLogic.dropCells([shot(5, 4)], [], grid);
    expect(result.grid[17][5]).toBeNull();
    expect(result.grid[15][5]).toBe('red');
  });

  test('続けて落としたマスは、前のマスの結果を見て行き先を選ぶこと', () => {
    const { grid } = gameLogic.dropCells([shot(5, 4), shot(5, 3), shot(5, 2)], [], createGrid(W, H));
    expect([grid[17][4], grid[17][5], grid[17][6]]).toEqual(['red', 'red', 'red']);
  });

  test('落ちる先に落下中のブロックがあれば、別の列を選ぶこと', () => {
    const falling = createBlock({ x: 5, y: 17 });
    const { grid } = gameLogic.dropCells([shot(5, 4)], [falling], createGrid(W, H));
    expect(grid[17][5]).toBeNull();
    expect(grid[17][4]).toBe('red');
  });

  test('撃った高さより上へは動かず、行き先が無ければ消えること', () => {
    const { grid, drops } = gameLogic.dropCells([shot(5, 16)], [createBlock({ x: 5, y: 17 })], createPile({ 4: 5, 6: 5 }));
    expect(drops).toEqual([]);
    expect(grid).toEqual(createPile({ 4: 5, 6: 5 }));
  });
});
