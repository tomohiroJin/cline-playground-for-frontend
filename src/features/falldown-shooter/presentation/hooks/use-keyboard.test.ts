import { renderHook, act } from '@testing-library/react';
import { useKeyboard } from './use-keyboard';
import type { KeyboardHandlers } from '../../domain/types';

describe('useKeyboard', () => {
  const createHandlers = (): KeyboardHandlers => ({
    left: jest.fn(),
    right: jest.fn(),
    fire: jest.fn(),
    skill1: jest.fn(),
    skill2: jest.fn(),
    skill3: jest.fn(),
  });

  test('ArrowLeft キーで left ハンドラーが呼ばれること', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(true, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    });

    expect(handlers.left).toHaveBeenCalledTimes(1);
  });

  test('ArrowRight キーで right ハンドラーが呼ばれること', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(true, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });

    expect(handlers.right).toHaveBeenCalledTimes(1);
  });

  test('スペースキーで fire ハンドラーが呼ばれること', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(true, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    });

    expect(handlers.fire).toHaveBeenCalledTimes(1);
  });

  test('ArrowUp キーで fire ハンドラーが呼ばれること', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(true, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    });

    expect(handlers.fire).toHaveBeenCalledTimes(1);
  });

  test('1,2,3 キーでスキルハンドラーが呼ばれること', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(true, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
    });

    expect(handlers.skill1).toHaveBeenCalledTimes(1);
    expect(handlers.skill2).toHaveBeenCalledTimes(1);
    expect(handlers.skill3).toHaveBeenCalledTimes(1);
  });

  test('enabled=false の場合キーイベントが無視されること', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(false, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    });

    expect(handlers.left).not.toHaveBeenCalled();
    expect(handlers.fire).not.toHaveBeenCalled();
  });

  test('repeat キーイベントが無視されること', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(true, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', repeat: true }));
    });

    expect(handlers.left).not.toHaveBeenCalled();
  });

  test('未登録キーは何もしないこと', () => {
    const handlers = createHandlers();
    renderHook(() => useKeyboard(true, handlers));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    });

    // どのハンドラーも呼ばれない
    Object.values(handlers).forEach(h => {
      expect(h).not.toHaveBeenCalled();
    });
  });

  test.each([' ', 'ArrowUp', 'ArrowLeft'])('押しっぱなしの "%s" で、ページをスクロールさせず、操作もくり返さないこと', key => {
    const action = jest.fn();
    renderHook(() => useKeyboard(true, { left: action, fire: action }));
    const press = (repeat: boolean) => {
      const event = new KeyboardEvent('keydown', { key, repeat, cancelable: true });
      act(() => {
        window.dispatchEvent(event);
      });
      return event.defaultPrevented;
    };

    expect(press(false)).toBe(true);
    expect(press(true)).toBe(true);
    expect(action).toHaveBeenCalledTimes(1);
  });

  test('一時停止中のように操作を渡さないキーは、ブラウザに任せること', () => {
    const pause = jest.fn();
    renderHook(() => useKeyboard(true, { pause }));
    const space = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    act(() => {
      window.dispatchEvent(space);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(space.defaultPrevented).toBe(false);
    expect(pause).toHaveBeenCalledTimes(1);
  });

  test('移動と射撃のキーを離したら伝え、ほかのキーでは伝えないこと', () => {
    const onRelease = jest.fn();
    renderHook(() => useKeyboard(true, createHandlers(), onRelease));
    [' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight', '1', 'Escape'].forEach(key =>
      window.dispatchEvent(new KeyboardEvent('keyup', { key }))
    );
    expect(onRelease.mock.calls).toEqual([['fire'], ['fire'], ['left'], ['right']]);
  });
});
