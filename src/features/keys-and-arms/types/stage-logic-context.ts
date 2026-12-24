/**
 * KEYS & ARMS — ステージのルールが受け取る依存関係の型定義
 */
import type { GameState } from './game-state';
import type { AudioModule } from './audio';
import type { ParticlesModule } from './particles-port';
import type { StageNavigator } from './stage-navigator';
import type { GameFlow } from '../core/game-flow';

/** ステージのルールに渡される依存関係の束（描画は含まない） */
export interface StageLogicContext {
  G: GameState;
  audio: AudioModule;
  particles: ParticlesModule;
  hud: GameFlow;
  /** ステージ遷移ナビゲータ */
  nav: StageNavigator;
}
