import { CONFIG } from '../config';
import { collisionDomain } from './collision-service';

describe('collisionDomain', () => {
  describe('check', () => {
    describe('正常系', () => {
      it('地上で距離が近い場合に地上衝突が検出される', () => {
        // Arrange
        const playerX = 50;
        const obstacleX = 60;
        const isJumping = false;
        const jumpY = 0;

        // Act
        const result = collisionDomain.check(playerX, obstacleX, isJumping, jumpY);

        // Assert
        expect(result.ground).toBe(true);
        expect(result.hit).toBe(true);
        expect(result.air).toBe(false);
      });

      it('地上でニアミス距離の場合にニアミスが検出される', () => {
        // Arrange
        const playerX = 50;
        const obstacleX = 80;
        const isJumping = false;
        const jumpY = 0;

        // Act
        const result = collisionDomain.check(playerX, obstacleX, isJumping, jumpY);

        // Assert
        expect(result.nearMiss).toBe(true);
        expect(result.hit).toBe(false);
      });

      it('十分に離れている場合に衝突もニアミスも検出されない', () => {
        // Arrange
        const playerX = 50;
        const obstacleX = 200;
        const isJumping = false;
        const jumpY = 0;

        // Act
        const result = collisionDomain.check(playerX, obstacleX, isJumping, jumpY);

        // Assert
        expect(result.ground).toBe(false);
        expect(result.air).toBe(false);
        expect(result.hit).toBe(false);
        expect(result.nearMiss).toBe(false);
      });
    });

    describe('境界値', () => {
      it('ジャンプ中かつ距離が近くジャンプ高度が閾値を超える場合に空中衝突が検出される', () => {
        // Arrange
        const playerX = 50;
        const obstacleX = 60;
        const isJumping = true;
        // airYThreshold は -18 なので、jumpY > -18（つまり -17 以上）で空中衝突
        const jumpY = CONFIG.collision.airYThreshold + 1;

        // Act
        const result = collisionDomain.check(playerX, obstacleX, isJumping, jumpY);

        // Assert
        expect(result.air).toBe(true);
        expect(result.hit).toBe(true);
        expect(result.ground).toBe(false);
      });

      it('ジャンプ中かつ距離が近いがジャンプ高度が閾値以下の場合に空中衝突が検出されない', () => {
        // Arrange
        const playerX = 50;
        const obstacleX = 60;
        const isJumping = true;
        const jumpY = CONFIG.collision.airYThreshold;

        // Act
        const result = collisionDomain.check(playerX, obstacleX, isJumping, jumpY);

        // Assert
        expect(result.air).toBe(false);
        expect(result.ground).toBe(false);
        expect(result.hit).toBe(false);
      });

      it('ジャンプ中は地上衝突が発生しない', () => {
        // Arrange
        const playerX = 50;
        const obstacleX = 55;
        const isJumping = true;
        // ジャンプ高度が低い（閾値以下）場合
        const jumpY = CONFIG.collision.airYThreshold;

        // Act
        const result = collisionDomain.check(playerX, obstacleX, isJumping, jumpY);

        // Assert
        expect(result.ground).toBe(false);
      });
    });
  });

  describe('checkFlying', () => {
    const { flyHeight, flySwing } = CONFIG.enemy;

    it.each([-flySwing, 0, flySwing])('揺れ %s のどこにいても、地上では当たらず、跳べば当たる', swing => {
      const enemyY = swing - flyHeight;
      expect(collisionDomain.checkFlying(200, 200, false, 0, enemyY).hit).toBe(false);
      expect(collisionDomain.checkFlying(200, 200, true, -60, enemyY).hit).toBe(true);
    });

    it('跳んで近くをかすめたときだけニアミスになる', () => {
      expect(collisionDomain.checkFlying(170, 200, true, -60, -flyHeight).nearMiss).toBe(true);
      expect(collisionDomain.checkFlying(170, 200, false, 0, -flyHeight).nearMiss).toBe(false);
      expect(collisionDomain.checkFlying(200 - CONFIG.collision.nearMissThreshold, 200, true, -60, -flyHeight).nearMiss).toBe(false);
    });
  });
});
