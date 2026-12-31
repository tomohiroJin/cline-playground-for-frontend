import { isCloseCall } from './close-call';
import { createInitialState, resolveTurn } from './turn';
import type { GameState } from './turn';
import { FIXED_BOAR_HOUR, toActions } from '../test-helpers';

// 最後の1手の、前と後
const lastTurnOf = (sequence: string): readonly [GameState, GameState] =>
  toActions(sequence).reduce<readonly [GameState, GameState]>(
    ([, state], action) => {
      const result = resolveTurn(FIXED_BOAR_HOUR, state, action);
      return [state, result.ok ? result.value : state];
    },
    [createInitialState(FIXED_BOAR_HOUR), createInitialState(FIXED_BOAR_HOUR)]
  );

describe('isCloseCall（危険のすぐ隣で、無事に手を終えたか）', () => {
  it('上下左右の隣が危険なマスで無事に終えたら、true', () => {
    // 鬼の周囲8マスの、すぐ外
    const [before, after] = lastTurnOf('↓');

    expect(after.guarded).toBe(false);
    expect(isCloseCall(FIXED_BOAR_HOUR, before, after)).toBe(false);
    expect(isCloseCall(FIXED_BOAR_HOUR, ...lastTurnOf('↓→・↑'))).toBe(true);
  });

  it('見つかった手と、襟の守りが身代わりになった手では、false', () => {
    const [before, guarded] = lastTurnOf('・・');
    const [last, caught] = lastTurnOf('・・・');

    expect(guarded.guarded).toBe(true);
    expect(isCloseCall(FIXED_BOAR_HOUR, before, guarded)).toBe(false);
    expect(caught.status).toBe('caught');
    expect(isCloseCall(FIXED_BOAR_HOUR, last, caught)).toBe(false);
  });
});
