import { manhattan, normAngle } from './geometry';

describe('domain/services/geometry', () => {
  describe('manhattan', () => {
    test('同じ点のマンハッタン距離は0', () => {
      expect(manhattan(0, 0, 0, 0)).toBe(0);
    });

    test('正しいマンハッタン距離を計算する', () => {
      expect(manhattan(1, 2, 4, 6)).toBe(7);
    });

    test('負の座標でも正しく計算する', () => {
      expect(manhattan(-1, -2, 3, 4)).toBe(10);
    });
  });

  describe('normAngle', () => {
    test('範囲内の角度はそのまま返す', () => {
      expect(normAngle(0)).toBe(0);
      expect(normAngle(1)).toBe(1);
      expect(normAngle(-1)).toBe(-1);
    });

    test('PI超の角度を正規化する', () => {
      const result = normAngle(Math.PI + 1);
      expect(result).toBeCloseTo(-Math.PI + 1);
    });

    test('-PI未満の角度を正規化する', () => {
      const result = normAngle(-Math.PI - 1);
      expect(result).toBeCloseTo(Math.PI - 1);
    });
  });
});
