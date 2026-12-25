import { getGoalSize, getMalletScale, isWithinGoal } from './comeback';
import { CONSTANTS } from './constants';
import { entityFactory } from './entities';

const { COMEBACK } = CONSTANTS;
const effect = () => entityFactory.createGameState(() => 0.5, 0).effects.player;
const losing = { p: 0, c: COMEBACK.THRESHOLD };

describe('カムバックの補正', () => {
  it('負けている側のゴールだけが狭くなる', () => {
    expect(getGoalSize(200, 'player', losing, CONSTANTS)).toBe(200 * (1 - COMEBACK.GOAL_REDUCTION));
    expect(getGoalSize(200, 'cpu', losing, CONSTANTS)).toBe(200);
    expect(getGoalSize(200, 'player', { p: 0, c: COMEBACK.THRESHOLD - 1 }, CONSTANTS)).toBe(200);
  });

  it('ゴールの両端ちょうどは、入っていないとみなす', () => {
    expect(isWithinGoal(300, 200, CONSTANTS)).toBe(true);
    expect(isWithinGoal(200, 200, CONSTANTS)).toBe(false);
    expect(isWithinGoal(400, 200, CONSTANTS)).toBe(false);
  });

  it('負けている側のマレットが大きくなる', () => {
    expect(getMalletScale(effect(), true, losing, 0, CONSTANTS)).toBe(1 + COMEBACK.MALLET_BONUS);
    expect(getMalletScale(effect(), false, losing, 0, CONSTANTS)).toBe(1);
  });

  it('Big の間だけ大きくなる', () => {
    const state = effect();
    state.big = { start: 1000, duration: 500, scale: 1.5 };
    const even = { p: 0, c: 0 };
    expect(getMalletScale(state, true, even, 1499, CONSTANTS)).toBe(1.5);
    expect(getMalletScale(state, true, even, 1500, CONSTANTS)).toBe(1);
  });
});
