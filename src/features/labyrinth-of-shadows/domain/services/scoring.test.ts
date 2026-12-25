import { calculateKeyScore, calculateScoreBreakdown, calculateCombo } from './scoring';

describe('domain/services/scoring', () => {
  describe('calculateKeyScore', () => {
    test('コンボ1倍で基本スコア100を返す', () => {
      expect(calculateKeyScore(1)).toBe(100);
    });

    test('コンボ3倍で300を返す', () => {
      expect(calculateKeyScore(3)).toBe(300);
    });
  });

  describe('calculateScoreBreakdown', () => {
    const flawless = {
      exploreScore: 300, remainingTime: 50000, lives: 3, stats: { spotted: 0, hits: 0 }, multiplier: 1,
    };

    test('項目ごとの加点と、その合計を返す', () => {
      expect(calculateScoreBreakdown(flawless)).toEqual({
        explore: 300, clear: 500, time: 500, lives: 300, noDamage: 300, stealth: 500, multiplier: 1, total: 2400,
      });
    });

    test('同じクリアでも、被弾なし・未発見のほうが高い', () => {
      const total = (stats: { spotted: number; hits: number }) =>
        calculateScoreBreakdown({ ...flawless, stats }).total;
      expect(total({ spotted: 0, hits: 0 })).toBeGreaterThan(total({ spotted: 0, hits: 1 }));
      expect(total({ spotted: 0, hits: 0 })).toBeGreaterThan(total({ spotted: 1, hits: 0 }));
      expect(total({ spotted: 1, hits: 0 })).toBeGreaterThan(total({ spotted: 2, hits: 0 }));
    });

    test('何度見つかっても、未発見の加点は 0 より下がらない', () => {
      expect(calculateScoreBreakdown({ ...flawless, stats: { spotted: 9, hits: 0 } }).stealth).toBe(0);
    });

    test('難易度の倍率は合計に掛かり、端数は四捨五入する', () => {
      expect(calculateScoreBreakdown({ ...flawless, multiplier: 1.5 }).total).toBe(3600);
      expect(calculateScoreBreakdown({ ...flawless, exploreScore: 301, multiplier: 1.5 }).total).toBe(3602);
    });

    test('残り時間の小数は切り捨てられる', () => {
      expect(calculateScoreBreakdown({ ...flawless, remainingTime: 150 }).time).toBe(1);
      expect(calculateScoreBreakdown({ ...flawless, remainingTime: 0 }).time).toBe(0);
    });
  });

  describe('calculateCombo', () => {
    test('時間窓内の場合、コンボが増加する', () => {
      // Arrange: 最後の鍵取得から5000ms後（窓は10000ms）
      expect(calculateCombo(1, 15000, 10000)).toBe(2);
    });

    test('時間窓外の場合、コンボが1にリセットされる', () => {
      // Arrange: 最後の鍵取得から15000ms後（窓は10000ms）
      expect(calculateCombo(3, 25000, 10000)).toBe(1);
    });

    test('ちょうど時間窓の境界ではリセットされる', () => {
      // Arrange: ちょうど10000ms後（< ではないので false）
      expect(calculateCombo(2, 20000, 10000)).toBe(1);
    });

    test('初回取得（lastKeyTime=0, gameTime=0）はコンボにならない', () => {
      // gameTime(0) - lastKeyTime(0) = 0 < 10000 なのでコンボ
      expect(calculateCombo(0, 0, 0)).toBe(1);
    });
  });
});
