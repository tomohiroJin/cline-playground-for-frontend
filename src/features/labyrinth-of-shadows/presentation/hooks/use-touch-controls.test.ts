import { act, fireEvent, renderHook } from '@testing-library/react';
import { useTouchControls } from './use-touch-controls';

/** jsdom には PointerEvent の種類が無いので、値を付けて送る */
const firePointer = (type: string, pointerType: string) =>
  act(() => { window.dispatchEvent(Object.assign(new Event(type), { pointerType })); });

const setPrimaryPointer = (matches: boolean) => {
  window.matchMedia = jest.fn().mockReturnValue({ matches }) as unknown as typeof window.matchMedia;
};

describe('useTouchControls', () => {
  const original = window.matchMedia;
  afterEach(() => { window.matchMedia = original; });

  test('マウスの端末ではボタンを出さず、画面に触れたら出す', () => {
    setPrimaryPointer(true);
    const { result } = renderHook(() => useTouchControls());
    expect(result.current).toBe(false);
    firePointer('pointerdown', 'touch');
    expect(result.current).toBe(true);
  });

  test('タッチの端末では最初から出し、マウスを動かすかキーを押したら隠す', () => {
    setPrimaryPointer(false);
    const { result } = renderHook(() => useTouchControls());
    expect(result.current).toBe(true);
    firePointer('pointermove', 'mouse');
    expect(result.current).toBe(false);
    firePointer('pointerdown', 'touch');
    fireEvent.keyDown(window, { key: 'w' });
    expect(result.current).toBe(false);
  });
});
