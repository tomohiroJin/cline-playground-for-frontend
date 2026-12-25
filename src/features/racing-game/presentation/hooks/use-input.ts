// キーボードとタッチの入力フック

import { useEffect, useRef, useCallback } from 'react';
import type { TouchButtonId, TouchState } from '../../application/ports/input-port';

/** isPlaying が真の間だけ、矢印キーと Space の既定の動作（スクロールとボタンの操作）を止める */
export const useInput = (isPlaying: () => boolean) => {
  const isPlayingRef = useRef(isPlaying);
  useEffect(() => { isPlayingRef.current = isPlaying; });

  const keys = useRef<Record<string, boolean>>({});
  const touch = useRef<TouchState>({ L: false, R: false, D: false });
  // キーダウン時に呼ばれるコールバック ref（ポーズ・ESC 等に使用）
  const onKeyDown = useRef<((key: string) => void) | null>(null);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      keys.current[e.key] = true;
      // コードベースのキー追跡（ハンドブレーキ用にShiftキーを識別）
      if (e.code) keys.current[`code:${e.code}`] = true;
      if (isPlayingRef.current() && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key))
        e.preventDefault();
      // コールバック呼び出し
      onKeyDown.current?.(e.key);
    };
    const ku = (e: KeyboardEvent) => {
      keys.current[e.key] = false;
      if (e.code) keys.current[`code:${e.code}`] = false;
    };
    const blur = () => {
      keys.current = {};
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const setTouch = useCallback((button: TouchButtonId, active: boolean) => {
    touch.current[button] = active;
  }, []);

  return { keys, touch, setTouch, onKeyDown };
};
