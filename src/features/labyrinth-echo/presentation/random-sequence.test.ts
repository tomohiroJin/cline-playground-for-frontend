import { createSeededRandom } from '../../../tests/seeded-random';
import { EV } from '../domain/events/event-data';
import { pickEvent } from '../domain/events/event-utils';
import { FRESH_META } from '../domain/models/meta-state';
import { FX_DEFAULTS } from '../domain/models/unlock';
import { getRandomSource } from './get-random-source';

// 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
describe('乱数の順番と回数', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ゲームと同じ乱数でイベントを選ぶ', () => {
    const random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());

    const picked = [1, 2, 3, 4, 5].map(floor => {
      const usedIds: string[] = [];
      for (let i = 0; i < 6; i++) {
        const event = pickEvent({ events: EV, floor, usedIds, meta: FRESH_META, fx: { ...FX_DEFAULTS, chainBoost: true }, rng: getRandomSource() });
        if (event) usedIds.push(event.id);
      }
      return usedIds.join(' ');
    });

    expect({ picked, next: random() }).toMatchSnapshot();
  });
});
