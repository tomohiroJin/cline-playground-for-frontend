import { Config } from '../config';
import { ObstacleType } from '../constants';
import type { Obstacle } from '../types';
import { DangerDomain } from './danger-service';

describe('DangerDomain', () => {
  describe('calcLevel', () => {
    it('前方に障害物がある場合に危険度を返す', () => {
      // Arrange: dir=1 で前方（右側）に近い岩を配置
      const obs: Obstacle[] = [
        { t: ObstacleType.ROCK, pos: 0.5, passed: false },
      ];
      const width = Config.screen.width;
      const px = 40 + 0.5 * (width - 80) - 50; // 障害物の50px手前
      const speed = Config.speed.max;

      // Act
      const level = DangerDomain.calcLevel(obs, px, 1, speed, width);

      // Assert
      expect(level).toBeGreaterThan(0);
      expect(level).toBeLessThanOrEqual(1);
    });

    it('障害物がスコアアイテムの場合は危険度 0 を返す', () => {
      // Arrange
      const obs: Obstacle[] = [
        { t: ObstacleType.SCORE, pos: 0.5, passed: false },
      ];
      const width = Config.screen.width;
      const px = 40 + 0.5 * (width - 80) - 50;

      // Act
      const level = DangerDomain.calcLevel(obs, px, 1, 10, width);

      // Assert
      expect(level).toBe(0);
    });

    it('障害物が後方にある場合は危険度 0 を返す', () => {
      // Arrange: dir=1 で後方（左側）に障害物
      const obs: Obstacle[] = [
        { t: ObstacleType.ROCK, pos: 0.1, passed: false },
      ];
      const width = Config.screen.width;
      const px = width - 40; // 画面右端

      // Act
      const level = DangerDomain.calcLevel(obs, px, 1, 10, width);

      // Assert
      expect(level).toBe(0);
    });

    it('障害物が TAKEN の場合は危険度 0 を返す', () => {
      // Arrange
      const obs: Obstacle[] = [
        { t: ObstacleType.TAKEN, pos: 0.5, passed: false },
      ];
      const width = Config.screen.width;
      const px = 40 + 0.5 * (width - 80) - 50;

      // Act
      const level = DangerDomain.calcLevel(obs, px, 1, 10, width);

      // Assert
      expect(level).toBe(0);
    });

    it('障害物がない場合は危険度 0 を返す', () => {
      // Act
      const level = DangerDomain.calcLevel([], 100, 1, 10, Config.screen.width);

      // Assert
      expect(level).toBe(0);
    });
  });
});
