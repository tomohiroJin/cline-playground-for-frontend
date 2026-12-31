import { createBulletsForWeapon, createChargedShot } from './weapon';
import { WEAPON_COOLDOWN } from './constants';

describe('createBulletsForWeapon', () => {
  describe('torpedo', () => {
    test('power=1 で1発の弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'torpedo', 1, false);
      expect(bullets).toHaveLength(1);
      expect(bullets[0].weaponType).toBe('torpedo');
    });

    test('power=3 で2発の弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'torpedo', 3, false);
      expect(bullets).toHaveLength(2);
    });

    test('power=4 で3発の弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'torpedo', 4, false);
      expect(bullets).toHaveLength(3);
    });

    test('power=5 で4発の弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'torpedo', 5, false);
      expect(bullets).toHaveLength(4);
    });

    test('hasSpread=true で3発の弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'torpedo', 1, true);
      expect(bullets).toHaveLength(3);
    });
  });

  describe('sonarWave', () => {
    test('power=1 で3発の弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 1, false);
      expect(bullets).toHaveLength(3);
      expect(bullets[0].weaponType).toBe('sonarWave');
    });

    test('power=1 の damage が 2.5 であること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 1, false);
      expect(bullets[0].damage).toBe(2.5);
    });

    test('power=3 で5発、damage=3.5 であること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 3, false);
      expect(bullets).toHaveLength(5);
      expect(bullets[0].damage).toBe(3.5);
    });

    test('power=5 で5発、damage=4.5 であること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 5, false);
      expect(bullets).toHaveLength(5);
      expect(bullets[0].damage).toBe(4.5);
    });

    test('power=5 で lifespan=35 であること（短射程）', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 5, false);
      expect(bullets[0].lifespan).toBe(35);
    });

    test('lifespan が設定されていること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 1, false);
      bullets.forEach(b => {
        expect(b.lifespan).toBeDefined();
        expect(b.lifespan).toBeGreaterThan(0);
      });
    });

    test('hasSpread=true で8発の全方位弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 1, true);
      expect(bullets).toHaveLength(8);
    });

    test('hasSpread=true で後方にも弾が発射されること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'sonarWave', 1, true);
      // 下方向（+π/2付近）の弾があるか
      const downwardBullets = bullets.filter(b => Math.sin(b.angle) > 0.5);
      expect(downwardBullets.length).toBeGreaterThan(0);
    });
  });

  describe('bioMissile', () => {
    test('power=1 で1発のホーミング弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'bioMissile', 1, false);
      expect(bullets).toHaveLength(1);
      expect(bullets[0].homing).toBe(true);
      expect(bullets[0].weaponType).toBe('bioMissile');
    });

    test('power=3 で2発のホーミング弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'bioMissile', 3, false);
      expect(bullets).toHaveLength(2);
    });

    test('power=5 で3発のホーミング弾を生成すること', () => {
      const bullets = createBulletsForWeapon(Math.random, 200, 300, 'bioMissile', 5, false);
      expect(bullets).toHaveLength(3);
    });
  });
});

describe('createChargedShot', () => {
  test('torpedo チャージショットは貫通弾であること', () => {
    const bullets = createChargedShot(Math.random, 200, 300, 'torpedo');
    expect(bullets).toHaveLength(1);
    expect(bullets[0].charged).toBe(true);
    expect(bullets[0].piercing).toBe(true);
    expect(bullets[0].damage).toBe(5);
  });

  test('sonarWave チャージショットは8発の全方位弾であること', () => {
    const bullets = createChargedShot(Math.random, 200, 300, 'sonarWave');
    expect(bullets).toHaveLength(8);
    expect(bullets[0].damage).toBe(4.0);
    bullets.forEach(b => {
      expect(b.charged).toBe(true);
      expect(b.weaponType).toBe('sonarWave');
    });
  });

  test('bioMissile チャージショットは5発のホーミング弾であること', () => {
    const bullets = createChargedShot(Math.random, 200, 300, 'bioMissile');
    expect(bullets).toHaveLength(5);
    bullets.forEach(b => {
      expect(b.charged).toBe(true);
      expect(b.homing).toBe(true);
    });
  });
});

describe('WEAPON_COOLDOWN', () => {
  test('sonarWave のクールダウンが 200ms であること', () => {
    expect(WEAPON_COOLDOWN.sonarWave).toBe(200);
  });
});

describe('トーピードの W', () => {
  const fire = (power: number, hasSpread: boolean) => createBulletsForWeapon(Math.random, 0, 0, 'torpedo', power, hasSpread);

  test.each([1, 2, 3, 4, 5])('POW %d で取っても、元の弾が減らず左右に1発ずつ増えること', power => {
    const summary = (bullets: ReturnType<typeof fire>) => bullets.map(b => `${b.angle.toFixed(3)}:${b.damage}`);
    const [normal, spread] = [fire(power, false), fire(power, true)].map(summary);
    expect(spread).toEqual(expect.arrayContaining(normal));
    expect(spread).toHaveLength(normal.length + 2);
  });
});
