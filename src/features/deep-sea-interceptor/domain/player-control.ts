// ============================================================================
// Deep Sea Interceptor - プレイヤーの入力と移動
// ============================================================================

import { clamp } from '../../../shared/utils/math-utils';
import { CONFIG } from './constants';
import type { Position } from './types';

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
