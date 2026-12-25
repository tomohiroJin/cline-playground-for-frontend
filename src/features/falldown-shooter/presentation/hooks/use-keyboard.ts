// キーボード入力フック

import { useEffect } from 'react';
import type { HoldAction, KeyboardHandlers } from '../../domain/types';
import { KEY_BINDINGS } from '../../domain/constants';

type KeyAction = keyof KeyboardHandlers;

const ACTION_BY_KEY = new Map<string, KeyAction>(
  (Object.keys(KEY_BINDINGS) as KeyAction[]).flatMap(action =>
    KEY_BINDINGS[action].keys.map((key): [string, KeyAction] => [key, action])
  )
);

const isHoldAction = (action: KeyAction): action is HoldAction =>
  action === 'left' || action === 'right' || action === 'fire';

/**
 * キーボード入力を処理する。操作を渡さなかったキーは受け取らず、ブラウザに任せる。
 * 押し続けられる操作のキーを離したときは onRelease を呼ぶ
 */
export const useKeyboard = (
  enabled: boolean,
  handlers: Partial<KeyboardHandlers>,
  onRelease?: (action: HoldAction) => void
): void => {
  useEffect(() => {
    if (!enabled) return;

    const handleDown = (e: KeyboardEvent) => {
      const name = ACTION_BY_KEY.get(e.key);
      const action = name && handlers[name];
      if (!action) return;
      // 押しっぱなしのくり返しも止めないと、ページがスクロールする
      e.preventDefault();
      if (!e.repeat) action();
    };

    const handleUp = (e: KeyboardEvent) => {
      const name = ACTION_BY_KEY.get(e.key);
      if (name && isHoldAction(name)) onRelease?.(name);
    };

    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
    };
  }, [enabled, handlers, onRelease]);
};
