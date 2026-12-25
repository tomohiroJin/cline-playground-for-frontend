import { deriveSeed, pickInt, randomAt } from './rng';

describe('rng（シードから決まる乱数）', () => {
  it('同じシードと同じ番号からは、いつも同じ値になる', () => {
    expect(randomAt(20261225, 3)).toBe(randomAt(20261225, 3));
  });

  it('値は 0 以上 1 未満である', () => {
    const values = Array.from({ length: 1000 }, (_, index) => randomAt(7, index));

    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it('番号やシードが変われば、値も変わる', () => {
    const values = [randomAt(1, 0), randomAt(1, 1), randomAt(2, 0), randomAt(2, 1)];

    expect(new Set(values).size).toBe(4);
  });

  it('値は偏らない（1000個の平均が 0.5 に近い）', () => {
    const values = Array.from({ length: 1000 }, (_, index) => randomAt(99, index));
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;

    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
  });

  describe('pickInt', () => {
    it('下限から上限まで（両端を含む）の整数を、すべて出す', () => {
      const values = Array.from({ length: 200 }, (_, index) => pickInt(5, index, 2, 4));

      expect([...new Set(values)].sort()).toEqual([2, 3, 4]);
    });
  });

  describe('deriveSeed', () => {
    it('やり直しの回数ごとに、別の32ビットの符号なし整数になる', () => {
      const seeds = [0, 1, 2, 3].map((attempt) => deriveSeed(42, attempt));

      expect(new Set(seeds).size).toBe(4);
      expect(seeds.every((seed) => Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff)).toBe(true);
    });
  });
});
