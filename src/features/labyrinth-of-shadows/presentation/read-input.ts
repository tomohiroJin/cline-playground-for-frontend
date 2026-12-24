import type { TickInput } from '../application/game-tick';

/**
 * keysRef からティック入力を生成（投擲は throwStone 引数で合成する）。
 * キーボードは移動専用（矢印←→も横移動）。旋回はマウスルックと
 * タッチ◀▶ボタン（turnleft/turnright 仮想キー）のみ
 */
export function readInput(k: Record<string, boolean>, throwStone: boolean, useSpeed: boolean): TickInput {
  return {
    left: k['turnleft'] || false,
    right: k['turnright'] || false,
    forward: k['w'] || k['arrowup'] || false,
    backward: k['s'] || k['arrowdown'] || false,
    strafeLeft: k['a'] || k['arrowleft'] || false,
    strafeRight: k['d'] || k['arrowright'] || false,
    hide: k[' '] || false,
    sprint: k['shift'] || false,
    throwStone,
    useSpeed,
  };
}
