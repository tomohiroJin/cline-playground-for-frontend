import { act, renderHook } from '@testing-library/react';
import { GAME_STATE } from '../../domain/constants';
import { readInput } from '../../application/game-loop/read-input';
import type { GameStateValue } from '../../domain/types';
import { useGameInput } from './use-game-input';

describe('useGameInput', () => {
  it('窓の選択が外れたら、押していたキーを全て離した扱いにすること', () => {
    const { result } = renderHook(() =>
      useGameInput({
        state: GAME_STATE.PLAY,
        clearPhase: 0,
        startCountdown: jest.fn(),
        retrySameCourse: jest.fn(),
        goToTitle: jest.fn(),
        onCheat: jest.fn(),
      })
    );
    const input = () => readInput(result.current.keys.current, result.current.touchKeys.current, false);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft' }));
    });
    expect(input()).toMatchObject({ accel: true, left: true });

    act(() => {
      window.dispatchEvent(new Event('blur'));
    });

    expect(input().accel).toBeFalsy();
    expect(input().left).toBeFalsy();
  });

  it('画面のボタンを押したまま転んだら、次のゲームへ持ち越さないこと', () => {
    const { result, rerender } = renderHook(
      ({ state }: { state: GameStateValue }) =>
        useGameInput({ state, clearPhase: 0, startCountdown: jest.fn(), retrySameCourse: jest.fn(), goToTitle: jest.fn(), onCheat: jest.fn() }),
      { initialProps: { state: GAME_STATE.COUNTDOWN as GameStateValue } }
    );
    result.current.touchKeys.current.accel = true;
    // カウントダウン中から押していた分は、始まっても続く
    rerender({ state: GAME_STATE.PLAY });
    expect(result.current.touchKeys.current.accel).toBe(true);

    // ここでボタンが画面から消え、離した知らせが届かなくなる
    rerender({ state: GAME_STATE.DYING });
    expect(result.current.touchKeys.current.accel).toBe(false);
  });
});
