/**
 * KEYS & ARMS — エンジンコンテキストの型定義
 */
import type { DrawingAPI } from './rendering';
import type { HUDModule } from './hud';
import type { GameStorageRepository } from './storage-port';
import type { StageLogicContext } from './stage-logic-context';

/** エンジンコンテキスト（各モジュールに渡される依存関係の束） */
export interface EngineContext extends StageLogicContext {
  draw: DrawingAPI;
  hud: HUDModule;
  storage: GameStorageRepository;
}
