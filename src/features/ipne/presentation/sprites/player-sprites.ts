/**
 * プレイヤースプライトの選択
 *
 * 各クラスのスプライト定義は専用モジュール（warrior-sprites / thief-sprites）に分離済み。
 */

import { SpriteSheetDefinition } from './sprite-sheet';
import { WARRIOR_SPRITES } from './warrior-sprites';
import { THIEF_SPRITES } from './thief-sprites';

/** 方向の型 */
export type Direction = 'down' | 'up' | 'left' | 'right';

/**
 * プレイヤークラスと方向からスプライトシートを取得する
 *
 * @param playerClass - プレイヤーの職業（'warrior' | 'thief'）
 * @param direction - 向いている方向
 * @returns 該当するスプライトシート定義
 */
export function getPlayerSpriteSheet(
  playerClass: 'warrior' | 'thief',
  direction: Direction
): SpriteSheetDefinition {
  if (playerClass === 'warrior') {
    return WARRIOR_SPRITES[direction];
  }
  return THIEF_SPRITES[direction];
}
