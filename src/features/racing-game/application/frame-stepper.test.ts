// 描画の間隔から進める回数を決める処理のテスト

import { createFrameStepper } from './frame-stepper';
import { createSeededRandom } from '../../../tests/seeded-random';

/** 指定した更新頻度の画面で、時刻の揺れ（±jitter ms）を入れて seconds 秒分の回数を並べる */
const stepsAt = (hz: number, seconds: number, jitter = 0): number[] => {
  const random = createSeededRandom(1);
  const stepper = createFrameStepper();
  stepper.advance(0);
  return Array.from({ length: Math.round(hz * seconds) }, (_, i) =>
    stepper.advance((i + 1) * 1000 / hz + (random() * 2 - 1) * jitter).steps);
};
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('createFrameStepper', () => {
  it.each([30, 50, 60, 75, 90, 120, 144, 165, 240])('%iHz の画面でも、10秒で約600回進む', (hz) => {
    expect(Math.abs(sum(stepsAt(hz, 10)) - 600)).toBeLessThanOrEqual(1);
    expect(Math.abs(sum(stepsAt(hz, 10, 1)) - 600)).toBeLessThanOrEqual(6);
  });

  it.each([59.94, 60, 60.05])('%fHz の画面では、時刻が揺れても毎回ちょうど1回進む', (hz) => {
    expect(new Set(stepsAt(hz, 60, 1.5))).toEqual(new Set([1]));
  });

  it('時刻を 1ms 単位に丸めるブラウザの 60Hz でも、毎回ちょうど1回進む', () => {
    const stepper = createFrameStepper();
    stepper.advance(0);
    const steps = Array.from({ length: 3600 }, (_, i) => stepper.advance(Math.round((i + 1) * 1000 / 60)).steps);
    expect(new Set(steps)).toEqual(new Set([1]));
  });

  it.each([
    [[25, 1000 / 60, 25 / 3]],
    [[22, 16.2, 17, 1000 / 15 - 55.2]],
  ])('重い時に描画の遅れと取り戻し（%j ms）が続いても、進む回数は減らない', (pattern) => {
    const stepper = createFrameStepper();
    let time = 0;
    let steps = 0;
    stepper.advance(time);
    for (let i = 0; time < 30_000; i++) {
      time += pattern[i % pattern.length];
      steps += stepper.advance(time).steps;
    }
    expect(Math.abs(steps - time * 60 / 1000)).toBeLessThanOrEqual(6);
  });

  it('120Hz の画面では、1回おきに進む', () => {
    const steps = stepsAt(120, 1, 1);
    expect(steps.some((s, i) => i > 0 && s === steps[i - 1])).toBe(false);
  });

  it('最初の1回は、比べる時刻が無いので1回進める', () => {
    expect(createFrameStepper().advance(12345)).toEqual({ steps: 1, skippedMs: 0 });
  });

  it('長く止まったあとは、100ms 分だけ進めて残りは捨てる', () => {
    const stepper = createFrameStepper();
    stepper.advance(0);
    expect(stepper.advance(30_000)).toEqual({ steps: 6, skippedMs: 29_900 });
    expect(stepper.advance(30_000 + 1000 / 60)).toEqual({ steps: 1, skippedMs: 0 });
  });

  it('時刻が戻っても、進めない', () => {
    const stepper = createFrameStepper();
    stepper.advance(100);
    expect(stepper.advance(95)).toEqual({ steps: 0, skippedMs: 0 });
  });
});
