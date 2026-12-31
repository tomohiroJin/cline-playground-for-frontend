/**
 * 入力管理カスタムフック
 * キーボード入力の状態を管理する
 */
import { useRef, useEffect } from 'react';

/**
 * 固定が外れてからこの時間（ms）に届いた Esc は、固定を外したのと同じ1回の操作とみなす。
 * 固定中の Esc は、ブラウザが解除だけに使いページへ届けないことも、両方届けることもある
 */
const SAME_ESCAPE_WINDOW = 300;

/**
 * キーボード入力を管理するカスタムフック
 * @param screen - 現在の画面状態
 * @param onEscape - Escape キー押下時のコールバック（ポーズと再開の切り替え）
 * @param onLockLost - プレイ中にマウス視点の固定が外れたときのコールバック（ポーズにするだけで、再開はしない）
 */
export const useInput = (
  screen: string,
  onEscape: () => void,
  onLockLost: () => void
) => {
  const keysRef = useRef<Record<string, boolean>>({});
  const wasLockedRef = useRef(false);
  const lockLostAtRef = useRef(-Infinity);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && screen === 'playing') {
        e.preventDefault();
        const isSamePress = e.repeat || performance.now() - lockLostAtRef.current < SAME_ESCAPE_WINDOW;
        if (!isSamePress) onEscape();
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
      const wasLocked = wasLockedRef.current;
      wasLockedRef.current = Boolean(document.pointerLockElement);
      // ロック解除時のみクリア（取得時にクリアすると押下中の移動が途切れる）
      if (document.pointerLockElement) return;
      clearKeys();
      if (!wasLocked || screen !== 'playing') return;
      lockLostAtRef.current = performance.now();
      onLockLost();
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
  }, [screen, onEscape, onLockLost]);

  return { keysRef };
};
