/**
 * 盤面のスワイプ。指を 30px 以上動かして離すと、動きの大きいほうの軸の向きに1手動く。
 * 30px に満たない動きは、タップ（隣のマスを押す）や長押しとして扱う。
 */
import { useCallback, useRef } from 'react';
import type { Direction } from '../../domain/position';

/** 方向が決まる、指の動きの長さ（CSS px） */
export const SWIPE_THRESHOLD_PX = 30;

/** 指の動き（右と下が正）から、スワイプの向きを決める。短ければ undefined */
export const swipeDirectionOf = (dx: number, dy: number): Direction | undefined => {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD_PX) return undefined;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
};

type Point = { readonly x: number; readonly y: number };

type TouchLike = { readonly clientX: number; readonly clientY: number };

type SwipeTouchEvent = {
  readonly touches: ArrayLike<TouchLike>;
  readonly changedTouches: ArrayLike<TouchLike>;
};

export type SwipeHandlers = {
  readonly onTouchStart: (event: SwipeTouchEvent) => void;
  readonly onTouchEnd: (event: SwipeTouchEvent) => void;
  readonly onTouchCancel: () => void;
  readonly onClickCapture: (event: { stopPropagation: () => void }) => void;
};

export const useSwipe = (onSwipe: (direction: Direction) => void): SwipeHandlers => {
  const start = useRef<Point | undefined>(undefined);
  // スワイプのあとに届くクリックで、もう1手動いてしまわないようにする
  const didSwipe = useRef(false);

  const onTouchStart = useCallback((event: SwipeTouchEvent): void => {
    didSwipe.current = false;
    // 指が2本以上なら（拡大の操作など）、スワイプとして扱わない
    start.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : undefined;
  }, []);

  const onTouchEnd = useCallback(
    (event: SwipeTouchEvent): void => {
      const from = start.current;
      start.current = undefined;
      if (from === undefined || event.changedTouches.length === 0) return;
      const direction = swipeDirectionOf(event.changedTouches[0].clientX - from.x, event.changedTouches[0].clientY - from.y);
      if (direction === undefined) return;
      didSwipe.current = true;
      onSwipe(direction);
    },
    [onSwipe]
  );

  const onTouchCancel = useCallback((): void => {
    start.current = undefined;
  }, []);

  const onClickCapture = useCallback((event: { stopPropagation: () => void }): void => {
    if (didSwipe.current) event.stopPropagation();
    didSwipe.current = false;
  }, []);

  return { onTouchStart, onTouchEnd, onTouchCancel, onClickCapture };
};
