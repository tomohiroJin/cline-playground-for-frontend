// 押し続けている操作のくり返しのテスト

import { renderHook, act } from '@testing-library/react';
import { HOLD_INPUT } from '../../domain/constants';
import { useHeldInput } from './use-held-input';

const setup = () => {
  const actions = { left: jest.fn(), right: jest.fn(), fire: jest.fn() };
  const hook = renderHook(({ enabled }) => useHeldInput(enabled, actions), { initialProps: { enabled: true } });
  return { ...hook, actions };
};
const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

describe('useHeldInput', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('押した瞬間に1回動き、少し待ってから一定間隔で動き続けること', () => {
    const { result, actions } = setup();
    act(() => result.current.press('left'));
    expect(actions.left).toHaveBeenCalledTimes(1);
    advance(HOLD_INPUT.moveDelay - HOLD_INPUT.tick);
    expect(actions.left).toHaveBeenCalledTimes(1);
    advance(HOLD_INPUT.tick);
    expect(actions.left).toHaveBeenCalledTimes(2);
    advance(HOLD_INPUT.moveRepeat * 5);
    expect(actions.left).toHaveBeenCalledTimes(7);
  });

  test('離すと止まること', () => {
    const { result, actions } = setup();
    act(() => result.current.press('left'));
    act(() => result.current.release('left'));
    advance(1000);
    expect(actions.left).toHaveBeenCalledTimes(1);
  });

  test('左右を両方押したら後から押したほうへ動き、離すと残ったほうへ戻ること', () => {
    const { result, actions } = setup();
    act(() => result.current.press('left'));
    act(() => result.current.press('right'));
    advance(1000);
    expect(actions.left).toHaveBeenCalledTimes(1);
    expect(actions.right.mock.calls.length).toBeGreaterThan(5);
    act(() => result.current.release('right'));
    advance(1000);
    expect(actions.left.mock.calls.length).toBeGreaterThan(5);
  });

  test('移動しながら撃ち続けられること', () => {
    const { result, actions } = setup();
    act(() => result.current.press('left'));
    act(() => result.current.press('fire'));
    advance(1000);
    expect(actions.left.mock.calls.length).toBeGreaterThan(5);
    expect(actions.fire.mock.calls.length).toBeGreaterThan(5);
  });

  test('ポーズなどで無効になったら、押していた操作を忘れること', () => {
    const { result, rerender, actions } = setup();
    act(() => result.current.press('fire'));
    rerender({ enabled: false });
    rerender({ enabled: true });
    advance(1000);
    expect(actions.fire).toHaveBeenCalledTimes(1);
  });

  test('ウィンドウから離れたら止まること', () => {
    const { result, actions } = setup();
    act(() => result.current.press('left'));
    act(() => { window.dispatchEvent(new Event('blur')); });
    advance(1000);
    expect(actions.left).toHaveBeenCalledTimes(1);
  });
});
