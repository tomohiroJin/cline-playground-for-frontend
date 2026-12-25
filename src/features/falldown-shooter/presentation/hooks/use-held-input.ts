// 押し続けている操作をくり返すフック（キーと画面のボタンで共用する）

import { useCallback, useEffect, useRef } from 'react';
import type { HoldAction } from '../../domain/types';
import { HOLD_INPUT } from '../../domain/constants';
import { useInterval } from './use-interval';

interface UseHeldInputReturn {
  press: (action: HoldAction) => void;
  release: (action: HoldAction) => void;
}

/** 押した瞬間に1回動かし、離すまでくり返す。射撃の間隔は、呼び出し先の発射間隔に任せる */
export const useHeldInput = (
  enabled: boolean,
  actions: Record<HoldAction, () => void>
): UseHeldInputReturn => {
  // 押している操作と、次に動くまでの残り時間。後から押したものほど後ろに並ぶ
  const heldRef = useRef(new Map<HoldAction, number>());

  useEffect(() => {
    if (!enabled) heldRef.current.clear();
  }, [enabled]);

  useEffect(() => {
    // 離したことが届かないまま画面を離れると、押したままになる
    const releaseAll = () => heldRef.current.clear();
    window.addEventListener('blur', releaseAll);
    return () => window.removeEventListener('blur', releaseAll);
  }, []);

  useInterval(
    () => {
      const held = heldRef.current;
      if (held.has('fire')) actions.fire();

      const direction = [...held.keys()].filter(action => action !== 'fire').pop();
      if (!direction) return;
      const wait = (held.get(direction) ?? 0) - HOLD_INPUT.tick;
      if (wait > 0) {
        held.set(direction, wait);
        return;
      }
      held.set(direction, HOLD_INPUT.moveRepeat);
      actions[direction]();
    },
    HOLD_INPUT.tick,
    enabled
  );

  const press = (action: HoldAction) => {
    if (!enabled || heldRef.current.has(action)) return;
    heldRef.current.set(action, HOLD_INPUT.moveDelay);
    actions[action]();
  };

  const release = useCallback((action: HoldAction) => {
    heldRef.current.delete(action);
  }, []);

  return { press, release };
};
