/**
 * use-challenge-timer のテスト
 */
import { renderHook, act } from '@testing-library/react';
import { useChallengeTimer } from './use-challenge-timer';
import type { GameAction } from './actions';
import type { GameState } from '../../domain/types/game-state';
import { makeGameState, makeRun } from '../../__tests__/test-helpers';

/** 制限時間10秒のランを持つ状態を作る */
function timedState(overrides: Partial<GameState> = {}, timerStart = 1): GameState {
  return makeGameState({
    run: makeRun({ timeLimit: 10, timerStart }),
    phase: 'battle',
    battleSpd: 750,
    ...overrides,
  });
}

function setup(initial: GameState) {
  const dispatch = jest.fn<void, [GameAction]>();
  const hook = renderHook(({ state }) => useChallengeTimer(state, dispatch), {
    initialProps: { state: initial },
  });
  const advance = (seconds: number) => act(() => { jest.advanceTimersByTime(seconds * 1000); });
  return { ...hook, dispatch, advance };
}

describe('useChallengeTimer', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('制限時間の無いランでは残り時間を返さない', () => {
    const { result, dispatch, advance } = setup(makeGameState({ run: makeRun(), phase: 'battle' }));
    advance(20);
    expect(result.current).toBeUndefined();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it.each(['battle', 'evo', 'event', 'biome', 'awakening', 'ally_revive', 'keystone', 'prefinal'] as const)(
    '%s の画面で時間が来たら TIME_UP を1回送る',
    phase => {
      const { result, dispatch, advance } = setup(timedState({ phase }));
      advance(9);
      expect(result.current).toBe(1);
      expect(dispatch).not.toHaveBeenCalled();
      advance(5);
      expect(dispatch.mock.calls).toEqual([[{ type: 'TIME_UP' }]]);
    },
  );

  it('戦闘を一時停止している間は残り時間が減らない', () => {
    const { result, dispatch, advance, rerender } = setup(timedState());
    advance(4);
    rerender({ state: timedState({ battleSpd: 0 }) });
    advance(100);
    expect(result.current).toBe(6);
    rerender({ state: timedState() });
    expect(result.current).toBe(6);
    advance(3);
    expect(result.current).toBe(3);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('画面が変わっても経過時間を引き継ぐ', () => {
    const { result, advance, rerender } = setup(timedState());
    advance(4);
    rerender({ state: timedState({ phase: 'evo' }) });
    advance(3);
    expect(result.current).toBe(3);
  });

  it('次のランでは最初から数え直す', () => {
    const { result, dispatch, advance, rerender } = setup(timedState());
    advance(11);
    dispatch.mockClear();
    rerender({ state: timedState({ phase: 'over' }) });
    expect(result.current).toBeUndefined();
    rerender({ state: timedState({ phase: 'evo' }, 2) });
    expect(result.current).toBe(10);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
