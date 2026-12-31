// ============================================================================
// Deep Sea Interceptor - 画面の操作ボタンを出すかどうか
// ============================================================================

import { useCallback, useEffect, useState } from 'react';

/** 指で触る画面が主な機器か（スマートフォンなど） */
const isTouchDevice = (): boolean => window.matchMedia('(pointer: coarse)').matches;

/**
 * 最後に使った入力に合わせて、画面の操作ボタンを出すか隠すかを決める
 *
 * マウスだけで遊ぶ人が自分で「出す」にしたときは、キーを押しても出したままにする。
 */
export function useTouchControlsVisibility() {
  const [isShown, setIsShown] = useState(isTouchDevice);
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    const showOnTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch') setIsShown(true);
    };
    window.addEventListener('pointerdown', showOnTouch);
    return () => window.removeEventListener('pointerdown', showOnTouch);
  }, []);

  /** キーで操作した。隠せるなら隠す */
  const hideForKeyboard = useCallback(() => {
    if (!isPinned) setIsShown(false);
  }, [isPinned]);

  const toggle = useCallback(() => {
    setIsShown(!isShown);
    setIsPinned(!isShown);
  }, [isShown]);

  return { isShown, canHide: isShown && !isPinned, hideForKeyboard, toggle };
}
