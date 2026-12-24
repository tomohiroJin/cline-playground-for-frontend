import { advanceTransition } from './transition';
import { TRANSITION_TOTAL, TRANSITION_MID } from './constants';
import { createTestEngine } from '../__tests__/helpers/test-engine';

describe('advanceTransition', () => {
  it('残りカウントを1減らす', () => {
    const game = createTestEngine().game;
    game.transition = { t: TRANSITION_TOTAL, txt: '', fn: undefined, sub: '' };
    advanceTransition(game);
    expect(game.transition.t).toBe(TRANSITION_TOTAL - 1);
  });

  it('中点で登録コールバックを1回だけ実行する', () => {
    const game = createTestEngine().game;
    let calls = 0;
    game.transition = { t: TRANSITION_MID + 1, txt: '', fn: () => { calls++; }, sub: '' };
    advanceTransition(game); // t: MID+1 -> MID（中点でコールバック発火）
    expect(game.transition.t).toBe(TRANSITION_MID);
    expect(calls).toBe(1);
    advanceTransition(game); // t: MID -> MID-1（発火しない）
    expect(calls).toBe(1);
  });
});
