import { createFixedStepper, MAX_STEPS_PER_FRAME } from './fixed-step';

/** 画面の更新間隔（ms）を並べて、更新ごとの進める回数を返す */
const run = (intervals: readonly number[]): number[] => {
  const countSteps = createFixedStepper();
  let time = 1000;
  countSteps(time);
  return intervals.map(ms => countSteps((time += ms)));
};
const repeat = (count: number, interval: (i: number) => number) => Array.from({ length: count }, (_, i) => interval(i));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('固定刻み', () => {
  it('最初の更新では1回進める', () => {
    expect(createFixedStepper()(123_456)).toBe(1);
  });

  it.each([24, 30, 50, 60, 75, 90, 120, 144, 165, 240])('%iHz の画面でも、10秒で約600回進める', hz => {
    const total = sum(run(repeat(hz * 10, () => 1000 / hz)));
    expect(Math.abs(total - 600)).toBeLessThanOrEqual(1);
  });

  it.each([59, 59.94, 60, 60.05, 61])('60Hz 前後（%fHz）の画面では、時計が揺れても毎回ちょうど1回進める', hz => {
    // 1分間、更新の知らせが前後に最大1ms揺れる
    const jitter = (i: number) => Math.sin(i * 12.9898) * 1;
    const steps = run(repeat(3600, i => 1000 / hz + jitter(i + 1) - jitter(i)));
    expect(new Set(steps)).toEqual(new Set([1]));
  });

  it('120Hz の画面では、時計が揺れても2回に1回ずつ進める', () => {
    const jitter = (i: number) => Math.sin(i * 12.9898) * 1;
    const steps = run(repeat(1200, i => 1000 / 120 + jitter(i + 1) - jitter(i)));
    expect(steps.every((s, i) => s === (i % 2 === 0 ? 0 : 1))).toBe(true);
  });

  it('60Hz の画面で1回だけ更新が抜けたら、次に2回進めて追い付く', () => {
    const f = 1000 / 60;
    expect(run([f, f * 2, f, f])).toEqual([1, 2, 1, 1]);
  });

  it('長く止まったあとは上限までしか進めず、残りは捨てる', () => {
    expect(run([60_000, 1000 / 60, 1000 / 60])).toEqual([MAX_STEPS_PER_FRAME, 1, 1]);
  });

  it('時刻が進まない・戻るときは進めない', () => {
    expect(run([0, -50, 1000 / 60])).toEqual([0, 0, 1]);
  });
});
