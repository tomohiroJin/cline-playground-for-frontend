import { act, renderHook } from '@testing-library/react';
import { GAME_STATE } from '../../domain/constants';
import { readInput } from '../../application/game-loop/read-input';
import { useGameInput } from './use-game-input';

describe('useGameInput', () => {
  it('窓の選択が外れたら、押していたキーを全て離した扱いにすること', () => {
    const { result } = renderHook(() =>
      useGameInput({
        state: GAME_STATE.PLAY,
        clearPhase: 0,
        startCountdown: jest.fn(),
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
});
