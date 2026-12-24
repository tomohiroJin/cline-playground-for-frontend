import { CONFIG } from '../config';
import { comboDomain } from './combo-service';

describe('comboDomain', () => {
  describe('shouldActivate', () => {
    it('速度が閾値以上の場合に true を返す', () => {
      // Act & Assert
      expect(comboDomain.shouldActivate(8)).toBe(true);
    });

    it('速度が閾値未満の場合に false を返す', () => {
      // Act & Assert
      expect(comboDomain.shouldActivate(7)).toBe(false);
    });

    it('カスタム閾値を指定できる', () => {
      // Act & Assert
      expect(comboDomain.shouldActivate(5, 5)).toBe(true);
      expect(comboDomain.shouldActivate(4, 5)).toBe(false);
    });
  });

  describe('increment', () => {
    it('タイマーが残っている場合にコンボを加算する', () => {
      // Act
      const result = comboDomain.increment(2, 50);

      // Assert
      expect(result.combo).toBe(3);
      expect(result.timer).toBe(CONFIG.combo.timeout);
    });

    it('タイマーが 0 の場合にコンボを 1 にリセットする', () => {
      // Act
      const result = comboDomain.increment(5, 0);

      // Assert
      expect(result.combo).toBe(1);
    });

    it('最大コンボ数を超えない', () => {
      // Act
      const result = comboDomain.increment(CONFIG.combo.maxMultiplier, 50);

      // Assert
      expect(result.combo).toBe(CONFIG.combo.maxMultiplier);
    });
  });

  describe('reset', () => {
    it('コンボとタイマーを 0 にリセットする', () => {
      // Act
      const result = comboDomain.reset();

      // Assert
      expect(result.combo).toBe(0);
      expect(result.timer).toBe(0);
    });
  });

  describe('tick', () => {
    it('タイマーを 1 減少させる', () => {
      // Act & Assert
      expect(comboDomain.tick(10)).toBe(9);
    });

    it('タイマーが 0 以下にならない', () => {
      // Act & Assert
      expect(comboDomain.tick(0)).toBe(0);
    });
  });
});
