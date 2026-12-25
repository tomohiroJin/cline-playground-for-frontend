import { CONSTANTS } from './constants';
import { entityFactory } from './entities';
import { updateFever } from './fever';

const { FEVER_TRIGGER, FEVER_INTERVAL } = CONSTANTS.TIMING;

describe('フィーバー', () => {
  it('得点の無い時間が続くと始まり、上限までパックが増える', () => {
    const game = entityFactory.createGameState(() => 0.5, 0);
    const update = (now: number) => updateFever(() => 0.5, game, now, CONSTANTS);

    expect(update(FEVER_TRIGGER - 1)).toBe(false);
    expect(game.pucks).toHaveLength(1);
    // 始まりを知らせるのは一度だけ
    expect(update(FEVER_TRIGGER)).toBe(true);
    expect(update(FEVER_TRIGGER + 1)).toBe(false);
    expect(game.pucks).toHaveLength(2);
    update(FEVER_TRIGGER + FEVER_INTERVAL);
    expect(game.pucks).toHaveLength(3);
    update(FEVER_TRIGGER + FEVER_INTERVAL * 5);
    expect(game.pucks).toHaveLength(1 + CONSTANTS.FEVER.MAX_EXTRA_PUCKS);
  });
});
