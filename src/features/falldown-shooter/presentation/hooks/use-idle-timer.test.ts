import { renderHook, act } from '@testing-library/react';
import { useIdleTimer } from './use-idle-timer';

// フェイクタイマーを使用
jest.useFakeTimers();

describe('useIdleTimer', () => {
  test('タイムアウト後に onIdle が呼ばれること', () => {
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer(3000, onIdle, true));

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  test('enabled=false の場合 onIdle が呼ばれないこと', () => {
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer(3000, onIdle, false));

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(onIdle).not.toHaveBeenCalled();
  });

  test('reset を呼ぶとタイマーがリセットされること', () => {
    const onIdle = jest.fn();
    const { result } = renderHook(() => useIdleTimer(3000, onIdle, true));

    // 2秒経過
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(onIdle).not.toHaveBeenCalled();

    // リセット
    act(() => {
      result.current();
    });

    // さらに2秒（リセットから計2秒なので発火しない）
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(onIdle).not.toHaveBeenCalled();

    // さらに1秒（リセットから計3秒で発火）
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(onIdle).toHaveBeenCalledTimes(1);
  });
});
