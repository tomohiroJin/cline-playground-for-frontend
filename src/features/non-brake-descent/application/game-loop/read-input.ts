import type { InputState, TouchKeys } from '../../domain/types';

/** 押しているキーと画面のボタンから、1フレーム分の入力を作る。reversed のときは左右が入れ替わる。jumpPressed は、前のフレームより後に新しくジャンプを押したか */
export const readInput = (
  keys: Readonly<Record<string, boolean>>,
  touch: Readonly<TouchKeys>,
  reversed: boolean,
  jumpPressed = false
): InputState => {
  const left = keys.ArrowLeft || touch.left;
  const right = keys.ArrowRight || touch.right;
  return {
    left: reversed ? right : left,
    right: reversed ? left : right,
    accel: keys.KeyZ || touch.accel,
    jump: keys.KeyX || touch.jump,
    jumpPressed,
  };
};
