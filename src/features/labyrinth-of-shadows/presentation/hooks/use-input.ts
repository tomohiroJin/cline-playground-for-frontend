/**
 * 入力管理カスタムフック
 * キーボード入力の状態を管理する
 */
import { useRef, useEffect } from 'react';

/**
 * キーボード入力を管理するカスタムフック
 * @param screen - 現在の画面状態
 * @param onEscape - Escape キー押下時のコールバック
 */
export const useInput = (
  screen: string,
  onEscape: () => void
) => {
  const keysRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && screen === 'playing') {
        e.preventDefault();
        onEscape();
        return;
      }
      keysRef.current[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    // フォーカス喪失・タブ非表示・ポインタロック解除時に keyup を取り逃すと
    // 押しっぱなし扱いになり「勝手に移動し続ける」ため、全キー状態をクリアする
    const clearKeys = () => {
      keysRef.current = {};
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') clearKeys();
    };
    const onPointerLockChange = () => {
      // ロック解除時のみクリア（取得時にクリアすると押下中の移動が途切れる）
      if (!document.pointerLockElement) clearKeys();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }, [screen, onEscape]);

  return { keysRef };
};
