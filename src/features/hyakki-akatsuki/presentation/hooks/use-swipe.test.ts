import { act, renderHook } from '@testing-library/react';
import { SWIPE_THRESHOLD_PX, swipeDirectionOf, useSwipe } from './use-swipe';

const touchAt = (x: number, y: number): { clientX: number; clientY: number } => ({ clientX: x, clientY: y });

describe('use-swipe（盤面のスワイプ）', () => {
  describe('swipeDirectionOf', () => {
    it('方向が決まるのは、30px から', () => {
      expect(SWIPE_THRESHOLD_PX).toBe(30);
    });

    it.each([
      [30, 0, 'right'],
      [-30, 0, 'left'],
      [0, 30, 'down'],
      [0, -30, 'up'],
      [80, 20, 'right'],
      [-20, -80, 'up'],
      [-45, 44, 'left'],
    ] as const)('指が (%d, %d) 動いたら %s', (dx, dy, expected) => {
      expect(swipeDirectionOf(dx, dy)).toBe(expected);
    });

    it.each([
      [0, 0],
      [29, 0],
      [0, -29],
      [29, 29],
      [-10, 12],
    ])('指の動きが (%d, %d) なら、短すぎるので決まらない', (dx, dy) => {
      expect(swipeDirectionOf(dx, dy)).toBeUndefined();
    });

    it('縦と横が同じ長さなら、横にする', () => {
      expect(swipeDirectionOf(40, 40)).toBe('right');
      expect(swipeDirectionOf(-40, 40)).toBe('left');
    });
  });

  describe('useSwipe', () => {
    const swipe = (from: readonly [number, number], to: readonly [number, number], fingers = 1): jest.Mock => {
      const onSwipe = jest.fn();
      const { result } = renderHook(() => useSwipe(onSwipe));
      act(() => {
        result.current.onTouchStart({ touches: Array.from({ length: fingers }, () => touchAt(...from)), changedTouches: [touchAt(...from)] });
        result.current.onTouchEnd({ touches: [], changedTouches: [touchAt(...to)] });
      });
      return onSwipe;
    };

    it('指を 30px 以上動かして離すと、その向きを知らせる', () => {
      expect(swipe([100, 100], [100, 60])).toHaveBeenCalledWith('up');
      expect(swipe([100, 100], [135, 110])).toHaveBeenCalledWith('right');
    });

    it('動きが 30px に満たなければ、知らせない（タップや長押しとして扱う）', () => {
      expect(swipe([100, 100], [110, 120])).not.toHaveBeenCalled();
    });

    it('指が2本以上のときは、知らせない', () => {
      expect(swipe([100, 100], [100, 200], 2)).not.toHaveBeenCalled();
    });

    it('指を置かずに離した知らせだけが来ても、何もしない', () => {
      const onSwipe = jest.fn();
      const { result } = renderHook(() => useSwipe(onSwipe));

      act(() => result.current.onTouchEnd({ touches: [], changedTouches: [touchAt(0, 200)] }));

      expect(onSwipe).not.toHaveBeenCalled();
    });

    it('途中で取り消されたら、知らせない', () => {
      const onSwipe = jest.fn();
      const { result } = renderHook(() => useSwipe(onSwipe));

      act(() => {
        result.current.onTouchStart({ touches: [touchAt(0, 0)], changedTouches: [touchAt(0, 0)] });
        result.current.onTouchCancel();
        result.current.onTouchEnd({ touches: [], changedTouches: [touchAt(0, 200)] });
      });

      expect(onSwipe).not.toHaveBeenCalled();
    });

    it('スワイプの直後に届くクリックは1度だけ止め、次のクリックは通す', () => {
      const onSwipe = jest.fn();
      const { result } = renderHook(() => useSwipe(onSwipe));
      const first = { stopPropagation: jest.fn() };
      const second = { stopPropagation: jest.fn() };

      act(() => {
        result.current.onTouchStart({ touches: [touchAt(0, 0)], changedTouches: [touchAt(0, 0)] });
        result.current.onTouchEnd({ touches: [], changedTouches: [touchAt(60, 0)] });
        result.current.onClickCapture(first);
        result.current.onClickCapture(second);
      });

      expect(first.stopPropagation).toHaveBeenCalledTimes(1);
      expect(second.stopPropagation).not.toHaveBeenCalled();
    });

    it('タップのあとのクリックは止めない', () => {
      const { result } = renderHook(() => useSwipe(jest.fn()));
      const click = { stopPropagation: jest.fn() };

      act(() => {
        result.current.onTouchStart({ touches: [touchAt(0, 0)], changedTouches: [touchAt(0, 0)] });
        result.current.onTouchEnd({ touches: [], changedTouches: [touchAt(3, 2)] });
        result.current.onClickCapture(click);
      });

      expect(click.stopPropagation).not.toHaveBeenCalled();
    });
  });
});
