import { useEffect, useState } from 'react';

/** 主な操作がマウスの端末か。判定できない環境では、操作できなくならないようタッチとみなす */
const prefersMouse = (): boolean => window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true;

/**
 * タッチ用の操作ボタンを出すか。最後に使った入力で切り替える
 * （タッチ付きの PC でも、画面に触れればボタンが出て、キーかマウスを使えば消える）
 */
export const useTouchControls = (): boolean => {
  const [isTouch, setIsTouch] = useState(() => !prefersMouse());

  useEffect(() => {
    const onPointer = (e: PointerEvent) => setIsTouch(e.pointerType !== 'mouse');
    const onKeyDown = () => setIsTouch(false);
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('pointermove', onPointer);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return isTouch;
};
