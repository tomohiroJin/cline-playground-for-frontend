import { createQualityGovernor, QUALITY_LEVELS, readFixedQuality } from './quality';

/** 同じ間隔のフレームを seconds 秒ぶん流し、最後の段階を返す */
const run = (governor: ReturnType<typeof createQualityGovernor>, frameMs: number, seconds: number) => {
  let level = governor.level();
  for (let t = 0; t < seconds * 1000; t += frameMs) level = governor.sample(frameMs);
  return level;
};

describe('画質の自動調整', () => {
  test('なめらかなら、最も良い画質のまま', () => {
    expect(run(createQualityGovernor(), 16.7, 30)).toBe('high');
  });

  test('遅い状態が続くと、1段ずつ下げて最後は low で止まる', () => {
    const governor = createQualityGovernor();
    const seen = Array.from({ length: 12 }, () => run(governor, 40, 1));
    expect([...new Set(seen)]).toEqual(['high', 'medium', 'low']);
  });

  test('一瞬の引っかかりでは下げない', () => {
    const governor = createQualityGovernor();
    run(governor, 16.7, 5);
    governor.sample(400);
    expect(run(governor, 16.7, 5)).toBe('high');
  });

  test('下げた後は戻さない（行き来してちらつくため）', () => {
    const governor = createQualityGovernor();
    run(governor, 40, 4);
    const lowered = governor.level();
    expect(lowered).not.toBe('high');
    expect(run(governor, 16.7, 60)).toBe(lowered);
  });

  test('段が下がるほど、影・解像度・粒が軽くなる', () => {
    const { high, medium, low } = QUALITY_LEVELS;
    expect([high.shadows, medium.shadows, low.shadows]).toEqual([true, false, false]);
    expect(high.renderScale).toBeGreaterThan(low.renderScale);
    expect(high.dustCount).toBeGreaterThan(low.dustCount);
  });

  test.each([
    ['?quality=low', 'low'], ['?a=1&quality=high', 'high'], ['?quality=toString', undefined], ['', undefined],
  ])('URL の %s を %s と読む', (search, expected) => {
    expect(readFixedQuality(search)).toBe(expected);
  });
});
