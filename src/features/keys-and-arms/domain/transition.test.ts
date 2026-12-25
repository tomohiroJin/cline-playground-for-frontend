import { advanceTransition } from './transition';
import { TRANSITION_TOTAL, TRANSITION_MID } from './constants';
import { createTestEngine } from '../__tests__/helpers/test-engine';

describe('advanceTransition', () => {
  it('残りカウントを1減らす', () => {
    const game = createTestEngine().game;
    game.transition = { t: TRANSITION_TOTAL, txt: '', fn: undefined, sub: '', tip: '', hold: 0 };
    advanceTransition(game);
    expect(game.transition.t).toBe(TRANSITION_TOTAL - 1);
  });

  it('中点で登録コールバックを1回だけ実行する', () => {
    const game = createTestEngine().game;
    let calls = 0;
    game.transition = { t: TRANSITION_MID + 1, txt: '', fn: () => { calls++; }, sub: '', tip: '', hold: 0 };
    advanceTransition(game); // t: MID+1 -> MID（中点でコールバック発火）
    expect(game.transition.t).toBe(TRANSITION_MID);
    expect(calls).toBe(1);
    advanceTransition(game); // t: MID -> MID-1（発火しない）
    expect(calls).toBe(1);
  });

  it('要点を読む待ち時間があるうちは、中点の直前で止まる', () => {
    const game = createTestEngine().game;
    const fn = jest.fn();
    game.transition = { t: TRANSITION_MID + 2, txt: '', fn, sub: '', tip: 'TIP', hold: 1 };
    for (let i = 0; i < 5; i++) advanceTransition(game);
    expect(game.transition.t).toBe(TRANSITION_MID + 1);
    expect(fn).not.toHaveBeenCalled();

    game.transition.hold = 0;
    advanceTransition(game);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
