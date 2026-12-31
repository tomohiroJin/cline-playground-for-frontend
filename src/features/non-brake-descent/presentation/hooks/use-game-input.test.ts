import type React from 'react';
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
        retrySameCourse: jest.fn(), togglePause: jest.fn(),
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
        useGameInput({ state, clearPhase: 0, startCountdown: jest.fn(), retrySameCourse: jest.fn(), togglePause: jest.fn(), goToTitle: jest.fn(), onCheat: jest.fn() }),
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

  describe('新しく押したジャンプ', () => {
    const setup = () =>
      renderHook(
        ({ state }: { state: GameStateValue }) =>
          useGameInput({ state, clearPhase: 0, startCountdown: jest.fn(), retrySameCourse: jest.fn(), togglePause: jest.fn(), goToTitle: jest.fn(), onCheat: jest.fn() }),
        { initialProps: { state: GAME_STATE.PLAY as GameStateValue } }
      );
    const key = (type: 'keydown' | 'keyup', init: KeyboardEventInit = {}) =>
      act(() => {
        window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyX', ...init }));
      });

    it('1フレームより短く押して離しても覚えていて、1回だけ取り出せること', () => {
      const { result } = setup();
      key('keydown');
      key('keyup');
      expect(result.current.takeJumpPress()).toBe(true);
      expect(result.current.takeJumpPress()).toBe(false);
    });

    it('押しっぱなしの繰り返しは、新しく押したと数えないこと', () => {
      const { result } = setup();
      key('keydown');
      result.current.takeJumpPress();
      key('keydown', { repeat: true });
      expect(result.current.takeJumpPress()).toBe(false);
    });

    it('画面のボタンでも覚えること', () => {
      const { result } = setup();
      const event = { preventDefault: jest.fn() } as unknown as React.TouchEvent<HTMLButtonElement>;
      result.current.handleTouch('jump', true)(event);
      result.current.handleTouch('jump', false)(event);
      expect(result.current.takeJumpPress()).toBe(true);
    });

    it('ポーズ中に押した分は、再開しても跳ばないこと', () => {
      const { result, rerender } = setup();
      rerender({ state: GAME_STATE.PAUSED });
      key('keydown');
      rerender({ state: GAME_STATE.PLAY });
      expect(result.current.takeJumpPress()).toBe(false);
    });
  });

  describe('ポーズのキー', () => {
    const setup = (state: GameStateValue) => {
      const callbacks = { startCountdown: jest.fn(), retrySameCourse: jest.fn(), togglePause: jest.fn(), goToTitle: jest.fn(), onCheat: jest.fn() };
      renderHook(() => useGameInput({ state, clearPhase: 0, ...callbacks }));
      const press = (init: KeyboardEventInit) =>
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', init));
        });
      return { ...callbacks, press };
    };

    it.each([GAME_STATE.PLAY, GAME_STATE.PAUSED])('%s の間は P と Escape で切り替え、押し続けても1回だけなこと', state => {
      const { press, togglePause } = setup(state);
      press({ code: 'KeyP' });
      press({ code: 'KeyP', repeat: true });
      press({ code: 'KeyP', ctrlKey: true });
      expect(togglePause).toHaveBeenCalledTimes(1);
      press({ code: 'Escape' });
      expect(togglePause).toHaveBeenCalledTimes(2);
    });

    it('T でタイトルへ戻るのは、ポーズ中だけなこと', () => {
      const playing = setup(GAME_STATE.PLAY);
      playing.press({ code: 'KeyT' });
      expect(playing.goToTitle).not.toHaveBeenCalled();
      const paused = setup(GAME_STATE.PAUSED);
      paused.press({ code: 'KeyT' });
      expect(paused.goToTitle).toHaveBeenCalledTimes(1);
    });

    it('カウントダウン中はポーズしないこと', () => {
      const { press, togglePause } = setup(GAME_STATE.COUNTDOWN);
      press({ code: 'KeyP' });
      expect(togglePause).not.toHaveBeenCalled();
    });
  });
});
