// ============================================================================
// Deep Sea Interceptor - プレイヤーの入力と移動
// ============================================================================

import { clamp } from '../../../shared/utils/math-utils';
import { CONFIG } from './constants';
import type { GameState, Position } from './types';

/** 入力を解決（キーボード優先、タッチフォールバック） */
export function resolvePlayerInput(
  keys: Record<string, boolean>,
  touchInput: { dx: number; dy: number }
): { dx: number; dy: number } {
  let dx = touchInput.dx;
  let dy = touchInput.dy;
  if (keys['ArrowLeft'] || keys['a']) dx = -1;
  if (keys['ArrowRight'] || keys['d']) dx = 1;
  if (keys['ArrowUp'] || keys['w']) dy = -1;
  if (keys['ArrowDown'] || keys['s']) dy = 1;
  return { dx, dy };
}

/** プレイヤーが動ける範囲に位置を収める */
export const clampToPlayArea = ({ x, y }: Position): Position => ({
  x: clamp(x, 30, CONFIG.canvas.width - 30),
  y: clamp(y, 30, CONFIG.canvas.height - 100),
});

/** プレイヤー位置を更新（クランプ付き） */
export function updatePlayerPosition(
  player: Position,
  input: { dx: number; dy: number },
  speed: number
): Position {
  return clampToPlayArea({ x: player.x + input.dx * speed, y: player.y + input.dy * speed });
}

/** スティックの遊び（半径に対する割合）。これより浅い倒しでは動かない */
const STICK_DEAD_ZONE = 0.15;

/** この割合まで倒すと全速になる */
const STICK_FULL_TILT = 0.6;

/** スティックの中心からのずれを、移動の向きと強さ（長さ0〜1）に変える */
export function stickToDirection(offsetX: number, offsetY: number, radius: number): { dx: number; dy: number } {
  const distance = Math.hypot(offsetX, offsetY);
  const tilt = distance / radius;
  if (!(tilt > STICK_DEAD_ZONE)) return { dx: 0, dy: 0 };
  const strength = Math.min(1, tilt / STICK_FULL_TILT);
  return { dx: (offsetX / distance) * strength, dy: (offsetY / distance) * strength };
}

/** 撃つ操作（Z キーか SHOT ボタン）を続けているか */
export const isShooting = (keys: Record<string, boolean>, input: GameState['input']): boolean =>
  Boolean(keys['z'] || input.shoot);
