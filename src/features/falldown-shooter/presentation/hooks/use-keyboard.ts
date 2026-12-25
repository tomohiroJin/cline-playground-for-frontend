// キーボード入力フック

import { useEffect } from 'react';
import type { KeyboardHandlers } from '../../domain/types';

/** キーボード入力を処理する。操作を渡さなかったキーは受け取らず、ブラウザに任せる */
export const useKeyboard = (enabled: boolean, handlers: Partial<KeyboardHandlers>): void => {
  useEffect(() => {
    if (!enabled) return;

    const keyMap: Record<string, (() => void) | undefined> = {
      ArrowLeft: handlers.left,
      ArrowRight: handlers.right,
      ' ': handlers.fire,
      ArrowUp: handlers.fire,
      '1': handlers.skill1,
      '2': handlers.skill2,
      '3': handlers.skill3,
      Escape: handlers.pause,
      p: handlers.pause,
      P: handlers.pause,
    };

    const handle = (e: KeyboardEvent) => {
      const action = keyMap[e.key];
      if (!action) return;
      // 押しっぱなしのくり返しも止めないと、ページがスクロールする
      e.preventDefault();
      if (!e.repeat) action();
    };

    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [enabled, handlers]);
};
