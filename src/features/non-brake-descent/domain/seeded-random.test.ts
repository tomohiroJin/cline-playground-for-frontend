import { createSeed, createSeededRandom } from './seeded-random';

describe('createSeededRandom', () => {
  const take = (seed: number, count = 50) => {
    const random = createSeededRandom(seed);
    return Array.from({ length: count }, random);
  };

  it('同じ種なら同じ列、違う種なら違う列を返すこと', () => {
    expect(take(42)).toEqual(take(42));
    expect(take(42)).not.toEqual(take(43));
  });

  it('0以上1未満の値だけを返すこと', () => {
    for (const value of take(7, 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('整数でない種は受け付けないこと', () => {
    expect(() => createSeededRandom(0.5)).toThrow('整数ではありません');
  });

  it('乱数の端の値からも、使える種を作ること', () => {
    expect(createSeed(() => 0)).toBe(0);
    expect(createSeed(() => 1 - 2 ** -32)).toBe(2 ** 32 - 1);
  });
});
