import { Config } from '../config';
import { ComboDomain } from './combo-service';

describe('ComboDomain', () => {
  describe('shouldActivate', () => {
    it('速度が閾値以上の場合に true を返す', () => {
      // Act & Assert
      expect(ComboDomain.shouldActivate(8)).toBe(true);
    });

    it('速度が閾値未満の場合に false を返す', () => {
      // Act & Assert
      expect(ComboDomain.shouldActivate(7)).toBe(false);
    });

    it('カスタム閾値を指定できる', () => {
      // Act & Assert
      expect(ComboDomain.shouldActivate(5, 5)).toBe(true);
      expect(ComboDomain.shouldActivate(4, 5)).toBe(false);
    });
  });

  describe('increment', () => {
    it('タイマーが残っている場合にコンボを加算する', () => {
      // Act
      const result = ComboDomain.increment(2, 50);

      // Assert
      expect(result.combo).toBe(3);
      expect(result.timer).toBe(Config.combo.timeout);
    });

    it('タイマーが 0 の場合にコンボを 1 にリセットする', () => {
      // Act
      const result = ComboDomain.increment(5, 0);

      // Assert
      expect(result.combo).toBe(1);
    });

    it('最大コンボ数を超えない', () => {
      // Act
      const result = ComboDomain.increment(Config.combo.maxMultiplier, 50);

      // Assert
      expect(result.combo).toBe(Config.combo.maxMultiplier);
    });
  });

  describe('reset', () => {
    it('コンボとタイマーを 0 にリセットする', () => {
      // Act
      const result = ComboDomain.reset();

      // Assert
      expect(result.combo).toBe(0);
      expect(result.timer).toBe(0);
    });
  });

  describe('tick', () => {
    it('タイマーを 1 減少させる', () => {
      // Act & Assert
      expect(ComboDomain.tick(10)).toBe(9);
    });

    it('タイマーが 0 以下にならない', () => {
      // Act & Assert
      expect(ComboDomain.tick(0)).toBe(0);
    });
  });
});
