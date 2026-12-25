import { createSeededRandom } from '../../../tests/seeded-random';
import { createFramePacer, MAX_UPDATES_PER_FRAME, UPDATE_INTERVAL_MS } from './frame-pacer';

/** 描画の速さと時計の揺れを決めて、描画ごとの更新の回数を並べる */
const run = (hz: number, seconds: number, jitterMs = 0) => {
  const random = createSeededRandom(1);
  const plan = createFramePacer();
  plan(0);
  return Array.from({ length: Math.round(hz * seconds) }, (_, i) =>
    plan(((i + 1) * 1000) / hz + (random() * 2 - 1) * jitterMs)
  );
};

const total = (plans: { updates: number }[]) => plans.reduce((sum, { updates }) => sum + updates, 0);

describe('createFramePacer', () => {
  it.each([20, 30, 59.94, 60, 75, 90, 120, 144, 240])('%d Hz の画面でも、10秒で600回更新すること', hz => {
    for (const jitterMs of [0, 2]) {
      const plans = run(hz, 10, jitterMs);
      expect(Math.abs(total(plans) - 600)).toBeLessThanOrEqual(1);
      expect(plans.every(({ skippedMs }) => skippedMs === 0)).toBe(true);
    }
  });

  it('60Hz の画面では、時計が5ミリ秒揺れても毎回ちょうど1回更新すること', () => {
    expect(new Set(run(60, 60, 5).map(({ updates }) => updates))).toEqual(new Set([1]));
  });

  it('59.94Hz の画面でも、2回になるのは1分に4回までで、0回にはならないこと', () => {
    const counts = run(59.94, 60, 2).map(({ updates }) => updates);
    expect(counts.filter(updates => updates === 0)).toHaveLength(0);
    expect(counts.filter(updates => updates > 1).length).toBeLessThanOrEqual(4);
  });

  it('120Hz の画面では、時計が1.5ミリ秒揺れても1回おきに更新すること', () => {
    const counts = run(120, 10, 1.5).map(({ updates }) => updates);
    expect(counts.every((updates, i) => updates === (i % 2 === 0 ? 1 : 0))).toBe(true);
  });

  it('長く止まった後は上限の回数だけ進み、残りの時間を捨てて元の調子に戻ること', () => {
    const plan = createFramePacer();
    plan(0);
    const { updates, skippedMs } = plan(60_000);
    expect(updates).toBe(MAX_UPDATES_PER_FRAME);
    expect(updates * UPDATE_INTERVAL_MS + skippedMs).toBeCloseTo(60_000);
    expect(plan(60_000 + UPDATE_INTERVAL_MS)).toEqual({ updates: 1, skippedMs: 0 });
  });
});
