import { scoringDomain } from './scoring-service';

describe('scoringDomain', () => {
  describe('calcRampScore', () => {
    describe('正常系', () => {
      it('コンボが2以上の場合にベーススコアとコンボボーナスが計算される', () => {
        // Arrange
        const speed = 10;
        const combo = 3;

        // Act
        const result = scoringDomain.calcRampScore(speed, combo);

        // Assert
        // speed=10 は HIGH ランク、multiplier=3、base = 100 * 3 = 300
        // bonus = floor(300 * (3-1) * 0.5) = floor(300) = 300
        expect(result.base).toBe(300);
        expect(result.bonus).toBe(300);
      });
    });

    describe('境界値', () => {
      it('コンボが0の場合にボーナスが0になる', () => {
        // Arrange
        const speed = 10;
        const combo = 0;

        // Act
        const result = scoringDomain.calcRampScore(speed, combo);

        // Assert
        expect(result.base).toBe(300);
        expect(result.bonus).toBe(0);
      });

      it('コンボが1の場合にボーナスが0になる', () => {
        // Arrange
        const speed = 10;
        const combo = 1;

        // Act
        const result = scoringDomain.calcRampScore(speed, combo);

        // Assert
        expect(result.base).toBe(300);
        expect(result.bonus).toBe(0);
      });

      it('コンボが2の場合にボーナスが発生する', () => {
        // Arrange
        const speed = 10;
        const combo = 2;

        // Act
        const result = scoringDomain.calcRampScore(speed, combo);

        // Assert
        // bonus = floor(300 * (2-1) * 0.5) = floor(150) = 150
        expect(result.base).toBe(300);
        expect(result.bonus).toBe(150);
      });
    });
  });

  describe('calcFinal', () => {
    describe('正常系', () => {
      it('スコア・スピードボーナス・タイムボーナスの合計が返される', () => {
        // Arrange
        const score = 1000;
        const speedBonus = 200;
        const timeBonus = 50;

        // Act
        const result = scoringDomain.calcFinal(score, speedBonus, timeBonus);

        // Assert
        expect(result).toBe(1250);
      });
    });
  });

  describe('getRankData', () => {
    it('高スコアで S ランクを返す', () => {
      // Act
      const rank = scoringDomain.getRankData(50000);

      // Assert
      expect(rank.rank).toBe('S');
    });

    it('低スコアで D ランクを返す', () => {
      // Act
      const rank = scoringDomain.getRankData(0);

      // Assert
      expect(rank.rank).toBe('D');
    });

    it('中間スコアで B ランクを返す', () => {
      // Act
      const rank = scoringDomain.getRankData(15000);

      // Assert
      expect(rank.rank).toBe('B');
    });
  });

  describe('calcTimeBonus', () => {
    it('経過時間が短い場合に高いタイムボーナスを返す', () => {
      // Act
      const bonus = scoringDomain.calcTimeBonus(100);

      // Assert: (300 - 100) * 10 = 2000
      expect(bonus).toBe(2000);
    });

    it('経過時間が最大値を超える場合は 0 を返す', () => {
      // Act
      const bonus = scoringDomain.calcTimeBonus(400);

      // Assert
      expect(bonus).toBe(0);
    });

    it('カスタム最大値を指定できる', () => {
      // Act
      const bonus = scoringDomain.calcTimeBonus(50, 100);

      // Assert: (100 - 50) * 10 = 500
      expect(bonus).toBe(500);
    });
  });

  describe('getNextRank', () => {
    it.each([
      [0, 'C', 5000],
      [4999, 'C', 1],
      [5000, 'B', 10000],
      [49999, 'S', 1],
    ])('%s 点なら、次は %s で、あと %s 点なこと', (score, rank, remaining) => {
      expect(scoringDomain.getNextRank(score)).toMatchObject({ rank: { rank }, remaining });
    });

    it('最高ランクなら、次は無いこと', () => {
      expect(scoringDomain.getNextRank(50000)).toBeUndefined();
    });
  });
});
