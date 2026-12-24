/**
 * KEYS & ARMS — エンジンコンテキストの型定義
 */
import type { DrawingAPI } from './canvas/drawing-api';
import type { HUDModule } from './canvas/hud-module';
import type { GameStorageRepository } from '../application/ports/storage';
import type { StageLogicContext } from '../application/stage-logic-context';

/** エンジンコンテキスト（各モジュールに渡される依存関係の束） */
export interface EngineContext extends StageLogicContext {
  draw: DrawingAPI;
  hud: HUDModule;
  storage: GameStorageRepository;
}
