import { processBulletEnemyCollisions } from './bullet-enemy-collision';
import { DIFFICULTY_CONFIG, STAGGER_DAMAGE_MULTIPLIER, STAGGER_DURATION_MS, STAGGER_FREEZE_MS } from './constants';
import { updateSingleEnemy } from './enemy-update';
import { entityFactory } from './entity-factory';
import { movementStrategies } from './movement';
import type { Bullet, Enemy, EnemyType } from './types';
import { createChargedShot } from './weapon';
import { buildGameState, buildUiState } from '../test-factories';

const NOW = 10_000;
const random = () => 0.5;
const hit = (bullets: Bullet[], enemies: Enemy[], now = NOW) =>
  processBulletEnemyCollisions(random, bullets, enemies, 0, DIFFICULTY_CONFIG.standard, now);
const spawn = (type: EnemyType, x = 400, y = 180) => entityFactory.enemy(random, type, x, y);
const shoot = (power = 1) => createChargedShot(random, 400, 340, 'torpedo', power)[0];

/** 弾が敵を通り抜けるまで進める */
const passThrough = (bullet: Bullet, enemies: Enemy[]) => {
  let state = { bullets: [bullet], enemies };
  let hitSounds = 0;
  for (let frame = 0; frame < 40; frame++) {
    const result = hit(state.bullets.map(movementStrategies.bullet), state.enemies, NOW + frame);
    hitSounds += result.audioEvents.length;
    state = result;
  }
  return { ...state, hitSounds };
};

describe('溜めた一撃', () => {
  test('通り抜ける間、同じボスには1回だけ当たること', () => {
    const boss = spawn('boss1');
    const bullet = shoot();
    const { enemies, bullets } = passThrough(bullet, [boss]);
    expect(enemies[0].hp).toBe(boss.hp - bullet.damage);
    expect(bullets).toHaveLength(1);
  });

  test('縦に並んだ別々の敵には、それぞれ当たって貫くこと', () => {
    const { enemies } = passThrough(shoot(), [spawn('tank', 400, 60), spawn('tank', 400, 150), spawn('tank', 400, 240)]);
    expect(enemies).toHaveLength(0);
  });

  test('閉じた殻に当たると弾かれ、その弾では傷つけられないこと', () => {
    const boss = { ...spawn('boss5'), shellOpen: false };
    const bullet = { ...shoot(), x: 400, y: 200 };
    const blocked = hit([bullet], [boss]);
    expect(blocked.bullets).toHaveLength(1);
    const reopened = hit(blocked.bullets, [{ ...boss, shellOpen: true }]);
    expect(reopened.enemies[0].hp).toBe(boss.hp);
    expect(reopened.audioEvents).toHaveLength(0);
  });

  test.each(['torpedo', 'sonarWave', 'bioMissile'] as const)('%s の威力は、ショットの強さと一緒に上がること', weapon => {
    const damages = [1, 3, 5].map(power => createChargedShot(random, 0, 0, weapon, power)[0].damage);
    expect(damages[1]).toBeGreaterThan(damages[0]);
    expect(damages[2]).toBeGreaterThan(damages[1]);
  });
});

describe('ひるみ', () => {
  const normalShot = () => entityFactory.bullet(random, 400, 180, { damage: 2 });

  test.each(['boss1', 'midboss1'] as const)('%s は溜めた一撃でひるみ、直撃の位置を残すこと', type => {
    const result = hit([{ ...shoot(), x: 400, y: 200 }], [spawn(type)]);
    expect(result.enemies[0].staggeredAt).toBe(NOW);
    expect(result.chargeImpact).toEqual({ x: 400, y: 200, time: NOW });
    expect(result.audioEvents).toContainEqual({ name: 'chargeHit' });
  });

  test('連射の弾ではひるまないこと', () => {
    const result = hit([normalShot()], [spawn('boss1')]);
    expect(result.enemies[0].staggeredAt).toBeUndefined();
    expect(result.chargeImpact).toBeUndefined();
  });

  test('ひるんでいる間だけ、連射の弾が強く効くこと', () => {
    const boss = { ...spawn('boss1'), staggeredAt: NOW };
    const lossAt = (now: number) => boss.hp - hit([normalShot()], [boss], now).enemies[0].hp;
    expect(lossAt(NOW + STAGGER_DURATION_MS - 1)).toBe(2 * STAGGER_DAMAGE_MULTIPLIER);
    expect(lossAt(NOW + STAGGER_DURATION_MS)).toBe(2);
  });

  test('溜めた一撃の威力は、ひるんでいても変わらないこと', () => {
    const boss = { ...spawn('boss1'), staggeredAt: NOW };
    const bullet = { ...shoot(), y: 200 };
    expect(hit([bullet], [boss]).enemies[0].hp).toBe(boss.hp - bullet.damage);
  });

  test('ひるんだ直後だけ、動きと射撃が止まること', () => {
    const boss = { ...spawn('boss1', 400, 180), staggeredAt: NOW };
    const update = (now: number) => {
      const gd = buildGameState();
      const next = updateSingleEnemy(random, boss, gd, now, buildUiState(), [], []);
      return { moved: next.angle !== boss.angle, shots: gd.enemyBullets.length };
    };
    expect(update(NOW + STAGGER_FREEZE_MS - 1)).toEqual({ moved: false, shots: 0 });
    expect(update(NOW + STAGGER_FREEZE_MS)).toEqual({ moved: true, shots: 5 });
  });
});
