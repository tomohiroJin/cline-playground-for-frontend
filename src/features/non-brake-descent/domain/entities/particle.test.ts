import { CONFIG } from '../config';
import { createJetParticle, createNearMissEffect, createParticle, createParticles, createScorePopup } from './particle';

describe('particle', () => {
  // Math.random をモックして決定的なテストにする
  let randomSpy: jest.SpyInstance;

  beforeEach(() => {
    randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    randomSpy.mockRestore();
  });

  describe('createParticle', () => {
    it('指定した位置と色でパーティクルを生成する', () => {
      // Arrange
      const x = 100;
      const y = 200;
      const color = '#ff0000';

      // Act
      const particle = createParticle(Math.random, x, y, color);

      // Assert
      expect(particle.x).toBe(x);
      expect(particle.y).toBe(y);
      expect(particle.color).toBe(color);
      expect(particle.life).toBe(CONFIG.particle.lifetime);
      expect(typeof particle.vx).toBe('number');
      expect(typeof particle.vy).toBe('number');
    });

    it('カスタムライフタイムを指定できる', () => {
      // Arrange & Act
      const particle = createParticle(Math.random, 0, 0, '#fff', 50);

      // Assert
      expect(particle.life).toBe(50);
    });
  });

  describe('createParticles', () => {
    it('デフォルトの個数でパーティクル配列を生成する', () => {
      // Arrange & Act
      const particles = createParticles(Math.random, 10, 20, '#fff');

      // Assert
      expect(particles).toHaveLength(CONFIG.particle.defaultCount);
      particles.forEach((p) => {
        expect(p.x).toBe(10);
        expect(p.y).toBe(20);
        expect(p.color).toBe('#fff');
      });
    });

    it('指定した個数でパーティクル配列を生成する', () => {
      // Arrange & Act
      const particles = createParticles(Math.random, 0, 0, '#000', 3);

      // Assert
      expect(particles).toHaveLength(3);
    });
  });

  describe('createJetParticle', () => {
    it('ジェットパーティクルを生成する', () => {
      // Arrange
      const x = 100;
      const y = 200;
      const dir = 1;

      // Act
      const particle = createJetParticle(Math.random, x, y, dir);

      // Assert
      expect(particle.y).toBe(y + 5);
      expect(typeof particle.x).toBe('number');
      expect(typeof particle.vx).toBe('number');
      expect(typeof particle.vy).toBe('number');
      expect(typeof particle.life).toBe('number');
      // 色は '#ff6600' または '#ffaa00' のいずれか
      expect(['#ff6600', '#ffaa00']).toContain(particle.color);
    });
  });

  describe('createScorePopup', () => {
    it('スコアポップアップを生成する', () => {
      // Arrange & Act
      const popup = createScorePopup(50, 100, '+500');

      // Assert
      expect(popup).toEqual({
        x: 50,
        y: 100,
        text: '+500',
        color: '#fff',
        life: 60,
        vy: -2,
      });
    });

    it('カスタムカラーを指定できる', () => {
      // Arrange & Act
      const popup = createScorePopup(0, 0, '+100', '#ff0000');

      // Assert
      expect(popup.color).toBe('#ff0000');
    });
  });

  describe('createNearMissEffect', () => {
    it('ニアミスエフェクトを生成する', () => {
      // Arrange & Act
      const effect = createNearMissEffect(30, 40);

      // Assert
      expect(effect).toEqual({ x: 30, y: 40, life: 30, scale: 1 });
    });
  });
});
