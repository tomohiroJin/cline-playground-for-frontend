/**
 * KEYS & ARMS — ステージのルールが受け取る依存関係の型定義
 */
import type { GameState } from '../domain/types/game-state';
import type { Rng } from '../domain/math';
import type { AudioModule } from './ports/audio';
import type { ParticlesModule } from './ports/particles';
import type { StageNavigator } from './ports/stage-navigator';
import type { GameFlow } from './game-flow';

/** ステージのルールに渡される依存関係の束（描画は含まない） */
export interface StageLogicContext {
  game: GameState;
  audio: AudioModule;
  particles: ParticlesModule;
  hud: GameFlow;
  /** 乱数 */
  rand: Rng;
  /** ステージ遷移ナビゲータ */
  nav: StageNavigator;
}
