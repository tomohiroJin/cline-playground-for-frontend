// 進み具合と、2台の差のテスト

import { getRaceProgress, measureGap } from './race-progress';

const SQUARE = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];

describe('getRaceProgress', () => {
  it('同じ区間にいても、先を走る車のほうが大きい', () => {
    const car = { lap: 1, checkpointFlags: 1 };
    const behind = getRaceProgress(car, { seg: 0, pt: { x: 20, y: 0 } }, SQUARE);
    const ahead = getRaceProgress(car, { seg: 0, pt: { x: 70, y: 0 } }, SQUARE);
    expect(behind).toBeCloseTo(0.2);
    expect(ahead).toBeCloseTo(0.7);
  });

  it('スタートラインの手前から始まる車は、1周近く先にいることにならない', () => {
    const pt = { x: 0, y: 10 }; // 最後の区間の終わりぎわ
    expect(getRaceProgress({ lap: 1, checkpointFlags: 1 }, { seg: 3, pt }, SQUARE)).toBeCloseTo(-0.1);
    expect(getRaceProgress({ lap: 1, checkpointFlags: 0b11 }, { seg: 3, pt }, SQUARE)).toBeCloseTo(3.9);
  });

  it('スタートラインをまたいで次の周へ入っても、続きから増える', () => {
    const before = getRaceProgress({ lap: 1, checkpointFlags: 0b1111 }, { seg: 3, pt: { x: 0, y: 1 } }, SQUARE);
    const after = getRaceProgress({ lap: 2, checkpointFlags: 0 }, { seg: 0, pt: { x: 1, y: 0 } }, SQUARE);
    expect(after - before).toBeCloseTo(0.02);
  });
});

describe('measureGap', () => {
  const samples = [0, 1, 2, 3].map(i => ({ progress: i, timeMs: i * 1000 }));

  it('前の車が同じ所を通ってからの時間を返す', () => {
    expect(measureGap(samples, 2.4, 3500)).toBe(1500);
  });

  it('記録より手前にいれば、走り出してからの時間を返す', () => {
    expect(measureGap(samples, -0.5, 3500)).toBe(3500);
    expect(measureGap([], 1, 3500)).toBe(0);
  });
});
