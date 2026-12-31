/**
 * 座標のハッシュのテスト
 */
import { hashTileCoord } from './tile-variation';

describe('hashTileCoord', () => {
  it('決定論的（同じ座標で常に同じ値）', () => {
    expect(hashTileCoord(3, 7)).toBe(hashTileCoord(3, 7));
    expect(hashTileCoord(0, 0)).toBe(hashTileCoord(0, 0));
  });

  it('非負整数を返す', () => {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const h = hashTileCoord(x, y);
        expect(Number.isInteger(h)).toBe(true);
        expect(h).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('隣接座標で値が変わる（縞模様にならない）', () => {
    expect(hashTileCoord(5, 5)).not.toBe(hashTileCoord(6, 5));
    expect(hashTileCoord(5, 5)).not.toBe(hashTileCoord(5, 6));
  });
});
