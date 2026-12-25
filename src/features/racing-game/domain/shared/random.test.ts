// 乱数ジェネレータのテスト

import { createSeededRandom } from './random';

describe('random', () => {
  describe('createSeededRandom', () => {
    it('同じシードで同じ値列を返す', () => {
      const rng1 = createSeededRandom(42);
      const rng2 = createSeededRandom(42);

      const seq1 = Array.from({ length: 10 }, () => rng1());
      const seq2 = Array.from({ length: 10 }, () => rng2());

      expect(seq1).toEqual(seq2);
    });

    it('[0, 1) の範囲の値を返す', () => {
      const rng = createSeededRandom(123);
      for (let i = 0; i < 100; i++) {
        const val = rng();
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThan(1);
      }
    });

    it('異なるシードで異なる値列を返す', () => {
      const rng1 = createSeededRandom(1);
      const rng2 = createSeededRandom(2);

      const seq1 = Array.from({ length: 5 }, () => rng1());
      const seq2 = Array.from({ length: 5 }, () => rng2());

      expect(seq1).not.toEqual(seq2);
    });
  });
});
