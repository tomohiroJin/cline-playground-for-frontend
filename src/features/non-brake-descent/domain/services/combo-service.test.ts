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
    const { highFrom } = CONFIG.speed;
    const { timeout, maxMid, maxHigh } = CONFIG.combo;
    const mid = CONFIG.combo.minSpeed;

    /** 同じ速度で坂を続けて下りたときの、コンボの移り変わり */
    const descend = (start: number, speed: number, count: number): number[] => {
      const combos: number[] = [];
      for (let combo = start; combos.length < count; combos.push(combo)) combo = comboDomain.increment(combo, timeout, speed).combo;
      return combos;
    };

    it('タイマーが残っている場合にコンボを加算する', () => {
      expect(comboDomain.increment(2, 50, mid)).toEqual({ combo: 3, timer: timeout });
    });

    it('タイマーが 0 の場合にコンボを 1 にリセットする', () => {
      expect(comboDomain.increment(5, 0, highFrom).combo).toBe(1);
    });

    it('MID では 3 まで、HIGH では 5 まで伸びる', () => {
      expect([maxMid, maxHigh]).toEqual([3, 5]);
      expect(descend(0, mid, 6)).toEqual([1, 2, 3, 3, 3, 3]);
      expect(descend(0, highFrom, 6)).toEqual([1, 2, 3, 4, 5, 5]);
    });

    it('HIGH で伸ばした分は、MID に戻ると1段ごとに1つずつ減る', () => {
      expect(descend(5, mid, 4)).toEqual([4, 3, 3, 3]);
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
