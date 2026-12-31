import { createTorchGlow } from './torch-glow';

const TORCHES = [{ x: 1, z: 0 }, { x: 12, z: 0 }];
const VIEWER = { x: 0, y: 0 };

/** 指定した時間だけ進める */
const run = (glow: ReturnType<typeof createTorchGlow>, ms: number, shadows: { x: number; y: number }[] = []) => {
  for (let t = 0; t < ms; t += 16) glow.update(shadows, 16);
};

describe('松明の明るさ', () => {
  test('影のそばの松明だけが消える', () => {
    const glow = createTorchGlow(TORCHES);
    run(glow, 1500, [{ x: 1, y: 1 }]);
    expect(glow.level(0)).toBeLessThan(0.05);
    expect(glow.level(1)).toBeGreaterThan(0.95);
  });

  test('影が離れると灯り直す。消えるときより、ゆっくり戻る', () => {
    const glow = createTorchGlow(TORCHES);
    run(glow, 1500, [{ x: 1, y: 1 }]);
    run(glow, 500);
    expect(glow.level(0)).toBeLessThan(0.7);
    run(glow, 5000);
    expect(glow.level(0)).toBeGreaterThan(0.95);
  });

  test('鍵が響くと、近い松明から順に、すべて消える', () => {
    const glow = createTorchGlow(TORCHES);
    glow.blackout(VIEWER);
    run(glow, 350);
    expect(glow.level(0)).toBeLessThan(glow.level(1));
    run(glow, 1200);
    expect([glow.level(0), glow.level(1)].every(l => l < 0.1)).toBe(true);
  });

  test('灯りが落ちても、10秒以内にすべて戻る', () => {
    const glow = createTorchGlow(TORCHES);
    glow.blackout(VIEWER);
    run(glow, 10_000);
    expect([glow.level(0), glow.level(1)].every(l => l > 0.95)).toBe(true);
  });

  test('道しるべを引くと、道に沿う松明だけが残る', () => {
    const glow = createTorchGlow(TORCHES);
    glow.guideAlong([{ x: 11, y: 1 }]);
    run(glow, 1500);
    expect(glow.level(0)).toBeLessThan(0.05);
    expect(glow.level(1)).toBeGreaterThan(0.95);
  });
});
