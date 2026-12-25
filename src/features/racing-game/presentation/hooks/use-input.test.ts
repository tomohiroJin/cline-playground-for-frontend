// 遊んでいる間だけ、キーの既定の動作（スクロールとボタンの操作）を止めることのテスト

import { createEvent, fireEvent, renderHook } from '@testing-library/react';
import { useInput } from './use-input';

const press = (key: string) => {
  const event = createEvent.keyDown(window, { key });
  fireEvent(window, event);
  return event.defaultPrevented;
};

describe('useInput', () => {
  it.each(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '])('「%s」は、遊んでいる間だけ既定の動作を止める', (key) => {
    let isPlaying = false;
    const { result } = renderHook(() => useInput(() => isPlaying));
    expect(press(key)).toBe(false);
    isPlaying = true;
    expect(press(key)).toBe(true);
    expect(result.current.keys.current[key]).toBe(true);
  });

  it('遊んでいる間も、ほかのキーは止めない', () => {
    renderHook(() => useInput(() => true));
    expect(press('Tab')).toBe(false);
  });
});
