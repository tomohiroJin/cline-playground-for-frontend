import { createSeededRandom } from '../../../tests/seeded-random';
import { rand } from '../infrastructure/random';
import { wPick } from './scoring';
import { getDailyId } from './seeded-random';

// 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
describe('乱数の順番と回数', () => {
  let random: () => number;

  beforeEach(() => {
    random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('通常モードの乱数', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const rounds = Array.from({ length: 8 }, () => [
      rand.int(100),
      rand.pick(items),
      rand.chance(0.5),
      rand.shuffle(items).join(''),
    ]);
    expect({ rounds, next: random() }).toMatchSnapshot();
  });

  it('重み付きの選択', () => {
    const picks = Array.from({ length: 20 }, (_, i) => wPick([0.28, 0.36, 0.36], [i % 4], Math.random));
    expect({ picks, next: random() }).toMatchSnapshot();
  });
});

describe('getDailyId の日付', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    [new Date(2026, 0, 5, 0, 0, 0), '2026-01-05'],
    [new Date(2026, 11, 31, 23, 59, 59, 999), '2026-12-31'],
  ])('端末の時刻での日付を返す', (now, expected) => {
    jest.useFakeTimers({ now });
    expect(getDailyId(new Date())).toBe(expected);
  });
});
