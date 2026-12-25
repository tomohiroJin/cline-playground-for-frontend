/**
 * どの妖怪の危険範囲を見ているか。PC はマウスを乗せているあいだ、タッチは長押ししているあいだ。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { YokaiId } from '../../domain/yokai';

export const LONG_PRESS_MS = 400;

export type YokaiFocusHandlers = {
  readonly onMouseEnter: () => void;
  readonly onMouseLeave: () => void;
  readonly onTouchStart: () => void;
  readonly onTouchEnd: () => void;
  readonly onTouchCancel: () => void;
  readonly onContextMenu: (event: { preventDefault: () => void }) => void;
  readonly onClickCapture: (event: { stopPropagation: () => void }) => void;
};

export type YokaiFocus = {
  readonly focused: YokaiId | undefined;
  readonly handlersFor: (yokai: YokaiId) => YokaiFocusHandlers;
};

export const useYokaiFocus = (): YokaiFocus => {
  const [focused, setFocused] = useState<YokaiId | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // 長押しのあとに届くクリックで、妖怪のマスへ動いてしまわないようにする
  const didLongPress = useRef(false);

  const clearTimer = useCallback((): void => {
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const handlersFor = useCallback(
    (yokai: YokaiId): YokaiFocusHandlers => {
      const release = (): void => {
        clearTimer();
        setFocused(undefined);
      };
      return {
        onMouseEnter: () => setFocused(yokai),
        onMouseLeave: release,
        onTouchStart: () => {
          clearTimer();
          didLongPress.current = false;
          timer.current = setTimeout(() => {
            didLongPress.current = true;
            setFocused(yokai);
          }, LONG_PRESS_MS);
        },
        onTouchEnd: release,
        onTouchCancel: release,
        // 長押しで出るメニューを止める
        onContextMenu: (event) => event.preventDefault(),
        onClickCapture: (event) => {
          if (didLongPress.current) event.stopPropagation();
          didLongPress.current = false;
        },
      };
    },
    [clearTimer]
  );

  return { focused, handlersFor };
};
