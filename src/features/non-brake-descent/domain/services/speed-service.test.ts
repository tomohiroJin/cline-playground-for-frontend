import { CONFIG } from '../config';
import { SPEED_RANK } from '../constants';
import { speedDomain } from './speed-service';

describe('speedDomain', () => {
  describe('getRank', () => {
    describe('正常系', () => {
      it('速度が低い場合に LOW ランクが返される', () => {
        // Arrange
        const speed = 5;

        // Act
        const result = speedDomain.getRank(speed);

        // Assert
        expect(result).toBe(SPEED_RANK.LOW);
      });

      it('速度が中程度の場合に MID ランクが返される', () => {
        // Arrange
        const speed = 8;

        // Act
        const result = speedDomain.getRank(speed);

        // Assert
        expect(result).toBe(SPEED_RANK.MID);
      });

      it('速度が高い場合に HIGH ランクが返される', () => {
        // Arrange
        const speed = 12;

        // Act
        const result = speedDomain.getRank(speed);

        // Assert
        expect(result).toBe(SPEED_RANK.HIGH);
      });
    });

    describe('境界値', () => {
      it('速度が6の場合に MID ランクが返される', () => {
        // Arrange
        const speed = 6;

        // Act
        const result = speedDomain.getRank(speed);

        // Assert
        expect(result).toBe(SPEED_RANK.MID);
      });

      it('速度が10の場合に HIGH ランクが返される', () => {
        // Arrange
        const speed = 10;

        // Act
        const result = speedDomain.getRank(speed);

        // Assert
        expect(result).toBe(SPEED_RANK.HIGH);
      });

      it('速度が5.99の場合に LOW ランクが返される', () => {
        // Arrange
        const speed = 5.99;

        // Act
        const result = speedDomain.getRank(speed);

        // Assert
        expect(result).toBe(SPEED_RANK.LOW);
      });

      it('速度が9.99の場合に MID ランクが返される', () => {
        // Arrange
        const speed = 9.99;

        // Act
        const result = speedDomain.getRank(speed);

        // Assert
        expect(result).toBe(SPEED_RANK.MID);
      });
    });
  });

  describe('getBonus', () => {
    describe('正常系', () => {
      it('MID ランクの速度でスピードボーナスが返される', () => {
        // Arrange
        const speed = 9;

        // Act
        const result = speedDomain.getBonus(speed);

        // Assert
        expect(result).toBe(CONFIG.score.speedBonusMid);
      });

      it('HIGH ランクの速度でスピードボーナスが返される', () => {
        // Arrange
        const speed = 12;

        // Act
        const result = speedDomain.getBonus(speed);

        // Assert
        expect(result).toBe(CONFIG.score.speedBonusHigh);
      });
    });

    describe('境界値', () => {
      it('LOW ランクの速度でボーナスが0になる', () => {
        // Arrange
        const speed = 5;

        // Act
        const result = speedDomain.getBonus(speed);

        // Assert
        expect(result).toBe(0);
      });
    });
  });

  describe('accelerate', () => {
    describe('正常系', () => {
      it('加速時に速度が加速率分増加する', () => {
        // Arrange
        const speed = 5;
        const isAccelerating = true;

        // Act
        const result = speedDomain.accelerate(speed, isAccelerating);

        // Assert
        expect(result).toBeCloseTo(speed + CONFIG.speed.accelRate);
      });

      it('減速時に速度が減速率分減少する', () => {
        // Arrange
        const speed = 5;
        const isAccelerating = false;

        // Act
        const result = speedDomain.accelerate(speed, isAccelerating);

        // Assert
        expect(result).toBeCloseTo(speed - CONFIG.speed.decelRate);
      });
    });
  });

  describe('getColor', () => {
    it('LOW ランクで緑色を返す', () => {
      // Act & Assert
      expect(speedDomain.getColor(5)).toBe('#00ff88');
    });

    it('MID ランクで黄色を返す', () => {
      // Act & Assert
      expect(speedDomain.getColor(8)).toBe('#ffcc00');
    });

    it('HIGH ランクで赤色を返す', () => {
      // Act & Assert
      expect(speedDomain.getColor(12)).toBe('#ff3344');
    });
  });

  describe('getMultiplier', () => {
    it('LOW ランクで倍率 1 を返す', () => {
      // Act & Assert
      expect(speedDomain.getMultiplier(5)).toBe(1);
    });

    it('MID ランクで倍率 2 を返す', () => {
      // Act & Assert
      expect(speedDomain.getMultiplier(8)).toBe(2);
    });

    it('HIGH ランクで倍率 3 を返す', () => {
      // Act & Assert
      expect(speedDomain.getMultiplier(12)).toBe(3);
    });
  });

  describe('getNormalized', () => {
    it('最小速度で 0 を返す', () => {
      // Act & Assert
      expect(speedDomain.getNormalized(CONFIG.speed.min)).toBe(0);
    });

    it('最大速度で 1 を返す', () => {
      // Act & Assert
      expect(speedDomain.getNormalized(CONFIG.speed.max)).toBe(1);
    });
  });
});
