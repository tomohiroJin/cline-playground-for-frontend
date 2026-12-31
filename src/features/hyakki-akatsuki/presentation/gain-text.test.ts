import { describeGain } from './gain-text';

describe('gain-text（得点の理由の文）', () => {
  it.each([
    [{ kind: 'new', count: 1, points: 100 }, '新しい形 +100'],
    [{ kind: 'new', count: 2, points: 200 }, '新しい形2つ +200'],
    [{ kind: 'known', count: 1, points: 10 }, '見覚えた形 +10'],
    [{ kind: 'streak', count: 3, points: 30 }, '3手つづけて +30'],
    [{ kind: 'survived', count: 1, points: 50 }, '生き延びた +50'],
  ] as const)('%o は「%s」', (gain, expected) => {
    expect(describeGain(gain)).toBe(expected);
  });
});
