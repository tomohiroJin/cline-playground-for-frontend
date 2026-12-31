/**
 * キーボード操作用フック
 */
import { useEffect, useRef } from 'react';

/** ボタンやリンクを選んだ状態での操作か（そのボタン自身の動きに任せるときに使う） */
export const isOnControl = (event: KeyboardEvent): boolean =>
  event.target instanceof Element && event.target.closest('button, a') !== null;

/**
 * キーボードイベントリスナー
 * @param handler キーダウン時のハンドラ
 */
export function useKeys(handler: (event: KeyboardEvent) => void): void {
  const handlerRef = useRef(handler);

  // ハンドラを常に最新に保つ
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      handlerRef.current(event);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}
