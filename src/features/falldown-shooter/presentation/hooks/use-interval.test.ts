import { renderHook, act } from '@testing-library/react';
import { useInterval } from './use-interval';

// フェイクタイマーを使用
jest.useFakeTimers();

describe('useInterval', () => {
  test('enabled=true の場合コールバックが定期的に呼ばれること', () => {
    const callback = jest.fn();
    renderHook(() => useInterval(callback, 100, true));

    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(callback).toHaveBeenCalledTimes(3);
  });

  test('enabled=false の場合コールバックが呼ばれないこと', () => {
    const callback = jest.fn();
    renderHook(() => useInterval(callback, 100, false));

    act(() => {
      jest.advanceTimersByTime(500);
    });

    expect(callback).not.toHaveBeenCalled();
  });

  test('enabled を true→false に変更するとコールバックが停止すること', () => {
    const callback = jest.fn();
    const { rerender } = renderHook(
      ({ enabled }) => useInterval(callback, 100, enabled),
      { initialProps: { enabled: true } }
    );

    act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(callback).toHaveBeenCalledTimes(2);

    rerender({ enabled: false });

    act(() => {
      jest.advanceTimersByTime(300);
    });
    // 停止後は呼ばれない
    expect(callback).toHaveBeenCalledTimes(2);
  });

  test('delay 変更時にインターバルがリセットされること', () => {
    const callback = jest.fn();
    const { rerender } = renderHook(
      ({ delay }) => useInterval(callback, delay, true),
      { initialProps: { delay: 100 } }
    );

    act(() => {
      jest.advanceTimersByTime(250);
    });
    expect(callback).toHaveBeenCalledTimes(2);

    callback.mockClear();
    rerender({ delay: 200 });

    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(callback).toHaveBeenCalledTimes(2);
  });
});
