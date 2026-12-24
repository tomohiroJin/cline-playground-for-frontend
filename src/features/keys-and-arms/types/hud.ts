/**
 * KEYS & ARMS — HUD API の型定義
 */
import type { GameFlow } from '../core/game-flow';

/** HUD モジュール（createHUD の戻り値型） */
export interface HUDModule extends GameFlow {
  drawHUD(): void;
  drawTrans(): boolean;
}
