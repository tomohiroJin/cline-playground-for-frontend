import { approach, createSceneFx, updateSceneFx } from './scene-fx';

const step = (over: Partial<Parameters<typeof updateSceneFx>[1]> = {}) =>
  ({ closestEnemy: 99, hiding: false, wasHurt: false, dtMs: 16, ...over });

/** 1秒ぶん進める */
const settle = (over: Parameters<typeof step>[0]) => {
  const fx = createSceneFx();
  Array.from({ length: 125 }).forEach(() => updateSceneFx(fx, step(over)));
  return fx;
};

describe('画面の演出', () => {
  test('影が近いほど危険が増し、ランタンが暗くなる', () => {
    const [far, near] = [settle({ closestEnemy: 6 }), settle({ closestEnemy: 1 })];
    expect(near.danger).toBeGreaterThan(far.danger);
    expect(near.lantern).toBeLessThan(far.lantern);
    expect(near.lantern).toBeGreaterThan(0.4);
  });

  test('傷の乱れは、受けた瞬間が最大で、1秒以内に消える', () => {
    const fx = createSceneFx();
    updateSceneFx(fx, step({ wasHurt: true }));
    expect(fx.hurt).toBe(1);
    Array.from({ length: 62 }).forEach(() => updateSceneFx(fx, step()));
    expect(fx.hurt).toBe(0);
  });

  test('隠れると灯りを絞る', () => {
    expect(settle({ hiding: true }).lantern).toBeLessThan(0.35);
  });

  test('寄せる速さは、フレームの刻み方に左右されない', () => {
    expect(approach(approach(0, 1, 5, 8), 1, 5, 8)).toBeCloseTo(approach(0, 1, 5, 16), 10);
  });
});
