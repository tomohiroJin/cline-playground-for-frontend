import { fireEvent, renderHook } from '@testing-library/react';
import { usePlayer2Keys, useKeyboardInput } from './use-keyboard-input';
import { createKeyboardState } from '../../domain/keyboard';

describe('窓の選択が外れたとき', () => {
  it('1P の押したままのキーを離したことにする', () => {
    const { result } = renderHook(() =>
      useKeyboardInput({ current: null }, { current: 0 }, 'game', false, jest.fn())
    );
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(result.current.current.left).toBe(true);
    // 別の窓でキーを離すと、keyup は届かない
    fireEvent.blur(window);
    expect(result.current.current).toEqual(createKeyboardState());
  });

  it('2P の押したままのキーを離したことにする', () => {
    const { result } = renderHook(() => usePlayer2Keys(true));
    fireEvent.keyDown(window, { key: 'd' });
    expect(result.current.current.right).toBe(true);
    fireEvent.blur(window);
    expect(result.current.current).toEqual(createKeyboardState());
  });

  it('2P のキーは、試合の外では受け付けない', () => {
    const { result } = renderHook(() => usePlayer2Keys(false));
    fireEvent.keyDown(window, { key: 'd' });
    expect(result.current.current).toEqual(createKeyboardState());
  });
});
