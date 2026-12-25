import { mathUtils } from './math-utils';

describe('mathUtils', () => {
  describe('clamp', () => {
    describe('正常系', () => {
      it('値が最大値を超える場合に最大値にクランプされる', () => {
        // Arrange
        const value = 5;
        const min = 0;
        const max = 3;

        // Act
        const result = mathUtils.clamp(value, min, max);

        // Assert
        expect(result).toBe(3);
      });

      it('値が最小値を下回る場合に最小値にクランプされる', () => {
        // Arrange
        const value = -2;
        const min = 0;
        const max = 3;

        // Act
        const result = mathUtils.clamp(value, min, max);

        // Assert
        expect(result).toBe(0);
      });

      it('値が範囲内の場合にそのまま返される', () => {
        // Arrange
        const value = 2;
        const min = 0;
        const max = 3;

        // Act
        const result = mathUtils.clamp(value, min, max);

        // Assert
        expect(result).toBe(2);
      });
    });

    describe('境界値', () => {
      it('値が最小値ちょうどの場合にその値が返される', () => {
        // Arrange
        const value = 0;
        const min = 0;
        const max = 10;

        // Act
        const result = mathUtils.clamp(value, min, max);

        // Assert
        expect(result).toBe(0);
      });

      it('値が最大値ちょうどの場合にその値が返される', () => {
        // Arrange
        const value = 10;
        const min = 0;
        const max = 10;

        // Act
        const result = mathUtils.clamp(value, min, max);

        // Assert
        expect(result).toBe(10);
      });
    });
  });

  describe('lerp', () => {
    describe('正常系', () => {
      it('t=0.5 の場合に中間値が返される', () => {
        // Arrange
        const a = 0;
        const b = 10;
        const t = 0.5;

        // Act
        const result = mathUtils.lerp(a, b, t);

        // Assert
        expect(result).toBe(5);
      });
    });

    describe('境界値', () => {
      it('t=0 の場合に開始値が返される', () => {
        // Arrange
        const a = 0;
        const b = 10;
        const t = 0;

        // Act
        const result = mathUtils.lerp(a, b, t);

        // Assert
        expect(result).toBe(0);
      });

      it('t=1 の場合に終了値が返される', () => {
        // Arrange
        const a = 0;
        const b = 10;
        const t = 1;

        // Act
        const result = mathUtils.lerp(a, b, t);

        // Assert
        expect(result).toBe(10);
      });
    });
  });

  describe('normalize', () => {
    describe('正常系', () => {
      it('範囲の中間値を正規化すると0.5が返される', () => {
        // Arrange
        const value = 5;
        const min = 0;
        const max = 10;

        // Act
        const result = mathUtils.normalize(value, min, max);

        // Assert
        expect(result).toBe(0.5);
      });
    });

    describe('境界値', () => {
      it('min と max が同じ場合に0が返される', () => {
        // Arrange
        const value = 5;
        const min = 5;
        const max = 5;

        // Act
        const result = mathUtils.normalize(value, min, max);

        // Assert
        expect(result).toBe(0);
      });

      it('値が min ちょうどの場合に0が返される', () => {
        // Arrange
        const value = 0;
        const min = 0;
        const max = 10;

        // Act
        const result = mathUtils.normalize(value, min, max);

        // Assert
        expect(result).toBe(0);
      });

      it('値が max ちょうどの場合に1が返される', () => {
        // Arrange
        const value = 10;
        const min = 0;
        const max = 10;

        // Act
        const result = mathUtils.normalize(value, min, max);

        // Assert
        expect(result).toBe(1);
      });
    });
  });

  describe('randomRange', () => {
    let randomSpy: jest.SpyInstance;

    beforeEach(() => {
      randomSpy = jest.spyOn(Math, 'random');
    });

    afterEach(() => {
      randomSpy.mockRestore();
    });

    it('最小値と最大値の間のランダムな値を返す', () => {
      // Arrange
      randomSpy.mockReturnValue(0.5);

      // Act
      const result = mathUtils.randomRange(Math.random, 10, 20);

      // Assert: 10 + 0.5 * (20 - 10) = 15
      expect(result).toBe(15);
    });

    it('乱数が 0 の場合に最小値を返す', () => {
      // Arrange
      randomSpy.mockReturnValue(0);

      // Act
      const result = mathUtils.randomRange(Math.random, 5, 10);

      // Assert
      expect(result).toBe(5);
    });

    it('NaN を渡した場合にエラーをスローする', () => {
      // Act & Assert
      expect(() => mathUtils.randomRange(Math.random, NaN, 10)).toThrow();
    });

    it('min > max の場合にエラーをスローする', () => {
      // Act & Assert
      expect(() => mathUtils.randomRange(Math.random, 10, 5)).toThrow();
    });
  });

  describe('randomBool', () => {
    let randomSpy: jest.SpyInstance;

    beforeEach(() => {
      randomSpy = jest.spyOn(Math, 'random');
    });

    afterEach(() => {
      randomSpy.mockRestore();
    });

    it('乱数が確率未満の場合に true を返す', () => {
      // Arrange
      randomSpy.mockReturnValue(0.3);

      // Act & Assert
      expect(mathUtils.randomBool(Math.random, 0.5)).toBe(true);
    });

    it('乱数が確率以上の場合に false を返す', () => {
      // Arrange
      randomSpy.mockReturnValue(0.7);

      // Act & Assert
      expect(mathUtils.randomBool(Math.random, 0.5)).toBe(false);
    });

    it('デフォルト確率は 0.5 で動作する', () => {
      // Arrange
      randomSpy.mockReturnValue(0.3);

      // Act & Assert
      expect(mathUtils.randomBool(Math.random)).toBe(true);
    });

    it('NaN を渡した場合にエラーをスローする', () => {
      // Act & Assert
      expect(() => mathUtils.randomBool(Math.random, NaN)).toThrow();
    });
  });

  describe('clamp - 異常系', () => {
    it('NaN を渡した場合にエラーをスローする', () => {
      // Act & Assert
      expect(() => mathUtils.clamp(NaN, 0, 10)).toThrow();
    });

    it('min > max の場合にエラーをスローする', () => {
      // Act & Assert
      expect(() => mathUtils.clamp(5, 10, 0)).toThrow();
    });
  });

  describe('lerp - 異常系', () => {
    it('NaN を渡した場合にエラーをスローする', () => {
      // Act & Assert
      expect(() => mathUtils.lerp(NaN, 10, 0.5)).toThrow();
    });
  });
});
