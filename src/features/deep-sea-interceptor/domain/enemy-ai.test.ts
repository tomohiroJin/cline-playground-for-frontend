import { enemyAi } from './enemy-ai';
import { entityFactory } from './entity-factory';

describe('enemyAi', () => {
  describe('shouldShoot', () => {
    test('射撃可能な敵が発射間隔を超えたら射撃すること', () => {
      const enemy = entityFactory.enemy(Math.random, 'shooter', 100, 50);
      enemy.lastShotAt = 0;
      const now = 3000;
      expect(enemyAi.shouldShoot(enemy, now)).toBe(true);
    });

    test('射撃できない敵は射撃しないこと', () => {
      const enemy = entityFactory.enemy(Math.random, 'basic', 100, 50);
      expect(enemyAi.shouldShoot(enemy, 3000)).toBe(false);
    });

    test('画面外（y<=0）の敵は射撃しないこと', () => {
      const enemy = entityFactory.enemy(Math.random, 'shooter', 100, -10);
      expect(enemyAi.shouldShoot(enemy, 3000)).toBe(false);
    });

    test('発射間隔内では射撃しないこと', () => {
      const enemy = entityFactory.enemy(Math.random, 'shooter', 100, 50);
      enemy.lastShotAt = 2000;
      expect(enemyAi.shouldShoot(enemy, 2500)).toBe(false);
    });
  });

  describe('createBullets', () => {
    test('通常の敵は1発の弾を生成すること', () => {
      const enemy = entityFactory.enemy(Math.random, 'shooter', 100, 50);
      const bullets = enemyAi.createBullets(Math.random, enemy, { x: 100, y: 400 }, Date.now());
      expect(bullets).toHaveLength(1);
      expect(bullets[0].type).toBe('enemyBullet');
    });

    test('ボスは5発の弾を生成すること', () => {
      const boss = entityFactory.enemy(Math.random, 'boss', 200, 90);
      const bullets = enemyAi.createBullets(Math.random, boss, { x: 200, y: 400 }, Date.now());
      expect(bullets).toHaveLength(5);
    });

    test('弾の速度がターゲット方向であること', () => {
      const enemy = entityFactory.enemy(Math.random, 'shooter', 100, 0);
      const bullets = enemyAi.createBullets(Math.random, enemy, { x: 100, y: 100 }, Date.now());
      // ターゲットが真下なので vy > 0
      expect(bullets[0].vy).toBeGreaterThan(0);
    });
  });
});
