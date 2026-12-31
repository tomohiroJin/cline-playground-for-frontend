import { act, fireEvent, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { useInput } from './use-input';

/** マウス視点の固定（ポインタロック）を始める・外す。ブラウザと同じく、変わったことだけを知らせる */
const setPointerLock = (element: Element | null) => {
  Object.defineProperty(document, 'pointerLockElement', { value: element, configurable: true });
  fireEvent(document, new Event('pointerlockchange'));
};
const pressEscape = (init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key: 'Escape', ...init });

/** ゲーム画面と同じように、切り替えと「ポーズにする」を持たせる */
const renderInput = (initialScreen = 'playing') =>
  renderHook(
    ({ screen }) => {
      const [paused, setPaused] = useState(false);
      const [toggle] = useState(() => () => setPaused(p => !p));
      const [pause] = useState(() => () => setPaused(true));
      useInput(screen, toggle, pause);
      return paused;
    },
    { initialProps: { screen: initialScreen } }
  );

describe('useInput のポーズ', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    Reflect.deleteProperty(document, 'pointerLockElement');
  });

  test('Esc のキー入力が届かず、マウス視点の固定が外れただけでもポーズになる', () => {
    const { result } = renderInput();
    setPointerLock(document.body);
    expect(result.current).toBe(false);
    setPointerLock(null);
    expect(result.current).toBe(true);
  });

  test.each([
    ['キー入力が先', [pressEscape, () => setPointerLock(null)]],
    ['固定の解除が先', [() => setPointerLock(null), pressEscape]],
  ])('1回の Esc で両方が届いても、ポーズのまま（%s）', (_name, [first, second]) => {
    const { result } = renderInput();
    setPointerLock(document.body);
    first();
    second();
    expect(result.current).toBe(true);
  });

  test('Esc を押し続けても、ポーズが解除されない', () => {
    const { result } = renderInput();
    setPointerLock(document.body);
    setPointerLock(null);
    act(() => { jest.advanceTimersByTime(1000); });
    pressEscape({ repeat: true });
    expect(result.current).toBe(true);
  });

  test('固定が外れてポーズになった後、あらためて Esc を押すと再開する', () => {
    const { result } = renderInput();
    setPointerLock(document.body);
    setPointerLock(null);
    act(() => { jest.advanceTimersByTime(1000); });
    pressEscape();
    expect(result.current).toBe(false);
  });

  test('ポーズ中に固定が外れても、再開しない', () => {
    const { result } = renderInput();
    setPointerLock(document.body);
    pressEscape();
    act(() => { jest.advanceTimersByTime(1000); });
    setPointerLock(null);
    expect(result.current).toBe(true);
  });

  test('一度も固定していなければ、知らせが届いてもポーズにしない', () => {
    const { result } = renderInput();
    setPointerLock(null);
    expect(result.current).toBe(false);
  });

  test('脱出などで画面が切り替わって外れたときはポーズにせず、次の回にも持ち越さない', () => {
    const { result, rerender } = renderInput();
    setPointerLock(document.body);
    rerender({ screen: 'story' });
    setPointerLock(null);
    rerender({ screen: 'playing' });
    setPointerLock(null);
    expect(result.current).toBe(false);
  });
});
