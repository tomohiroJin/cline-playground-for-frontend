/**
 * KEYS & ARMS — パーティクル・ポップアップテスト
 */
import { createParticles } from './particles';
import { createRng } from '../../domain/math';
import type { ParticlesModule } from '../../application/ports/particles';
import type { ParticlePool } from '../../domain/types/particles';
import { createMockDrawingAPI } from '../../__tests__/helpers/mock-factories';

describe('particleSystem', () => {
  let particles: ParticlesModule;

  beforeEach(() => {
    const draw = createMockDrawingAPI();
    particles = createParticles(draw, createRng(Math.random));
  });

  describe('spawn', () => {
    it('プールにパーティクルを追加する', () => {
      const pool: ParticlePool = [];
      particles.particleSystem.spawn(pool, { x: 100, y: 100, n: 4 });
      expect(pool).toHaveLength(4);
    });

    it('パラメータが正しく設定される', () => {
      const pool: ParticlePool = [];
      particles.particleSystem.spawn(pool, {
        x: 50, y: 60, n: 1, vxSpread: 0, vySpread: 0, vyBase: -1, life: 20, s: 5,
      });
      expect(pool).toHaveLength(1);
      const p = pool[0];
      expect(p.life).toBe(20);
      expect(p.maxLife).toBe(20);
      expect(p.s).toBe(5);
    });

    it('デフォルトの生成数は4', () => {
      const pool: ParticlePool = [];
      particles.particleSystem.spawn(pool, { x: 0, y: 0 });
      expect(pool).toHaveLength(4);
    });

    it('プールを返す', () => {
      const pool: ParticlePool = [];
      const result = particles.particleSystem.spawn(pool, { x: 0, y: 0 });
      expect(result).toBe(pool);
    });
  });

  describe('updateAndDraw', () => {
    it('ライフが減少する', () => {
      const pool: ParticlePool = [];
      particles.particleSystem.spawn(pool, { x: 0, y: 0, n: 1, life: 10, vxSpread: 0, vySpread: 0 });
      const initialLife = pool[0].life;
      particles.particleSystem.updateAndDraw(pool);
      expect(pool[0].life).toBe(initialLife - 1);
    });

    it('座標が更新される', () => {
      const pool: ParticlePool = [{ x: 10, y: 20, vx: 1, vy: -1, life: 10, maxLife: 10, s: 3, rot: 0, gravity: 0 }];
      particles.particleSystem.updateAndDraw(pool);
      expect(pool[0].x).toBe(11);
      expect(pool[0].y).toBe(19);
    });

    it('ライフ切れで削除される', () => {
      const pool: ParticlePool = [{ x: 0, y: 0, vx: 0, vy: 0, life: 1, maxLife: 10, s: 3, rot: 0, gravity: 0 }];
      particles.particleSystem.updateAndDraw(pool);
      expect(pool).toHaveLength(0);
    });

    it('複数パーティクルで一部がライフ切れでも残りが保持される', () => {
      // Arrange: 3つのパーティクル（中央のみライフ切れ）
      const pool: ParticlePool = [
        { x: 1, y: 0, vx: 0, vy: 0, life: 10, maxLife: 10, s: 3, rot: 0, gravity: 0 },
        { x: 2, y: 0, vx: 0, vy: 0, life: 1, maxLife: 10, s: 3, rot: 0, gravity: 0 },
        { x: 3, y: 0, vx: 0, vy: 0, life: 10, maxLife: 10, s: 3, rot: 0, gravity: 0 },
      ];

      // Act
      particles.particleSystem.updateAndDraw(pool);

      // Assert: 2つ残る（順序は保証しない — スワップ削除）
      expect(pool).toHaveLength(2);
      const xs = pool.map(p => p.x).sort();
      expect(xs).toEqual([1, 3]);
    });

    it('重力が適用される', () => {
      const pool: ParticlePool = [{ x: 0, y: 0, vx: 0, vy: 0, life: 10, maxLife: 10, s: 3, rot: 0, gravity: 0.5 }];
      particles.particleSystem.updateAndDraw(pool);
      expect(pool[0].vy).toBe(0.5);
    });
  });
});

describe('popups', () => {
  let particles: ParticlesModule;

  beforeEach(() => {
    const draw = createMockDrawingAPI();
    particles = createParticles(draw, createRng(Math.random));
  });

  describe('add', () => {
    it('ポップアップを追加する', () => {
      particles.popups.add(100, 200, '+300');
      expect(particles.popups.pool).toHaveLength(1);
      expect(particles.popups.pool[0].t).toBe('+300');
      expect(particles.popups.pool[0].life).toBe(50);
    });
  });

  describe('clear', () => {
    it('ポップアップをすべてクリアする', () => {
      particles.popups.add(100, 200, '+300');
      particles.popups.add(200, 300, '+500');
      particles.popups.clear();
      expect(particles.popups.pool).toHaveLength(0);
    });
  });

  describe('updateAndDraw', () => {
    it('ライフが減少する', () => {
      particles.popups.add(100, 200, '+300');
      const initialLife = particles.popups.pool[0].life;
      particles.popups.updateAndDraw();
      expect(particles.popups.pool[0].life).toBe(initialLife - 1);
    });

    it('上昇移動する', () => {
      particles.popups.add(100, 200, '+300');
      const initialY = particles.popups.pool[0].y;
      particles.popups.updateAndDraw();
      expect(particles.popups.pool[0].y).toBeLessThan(initialY);
    });

    it('ライフ切れで削除される', () => {
      particles.popups.add(100, 200, '+300');
      particles.popups.pool[0].life = 1;
      particles.popups.updateAndDraw();
      expect(particles.popups.pool).toHaveLength(0);
    });
  });
});
