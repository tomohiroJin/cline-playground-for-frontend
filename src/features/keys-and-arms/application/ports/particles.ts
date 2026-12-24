/**
 * KEYS & ARMS — パーティクル・ポップアップの API の型定義
 */
import type { ParticlePool, ParticleSpawnParams, Popup } from '../../domain/types/particles';

/** パーティクルシステム API */
export interface ParticleSystemAPI {
  spawn(pool: ParticlePool, params: ParticleSpawnParams): ParticlePool;
  updateAndDraw(pool: ParticlePool, color?: string): void;
}

/** ポップアップシステム API */
export interface PopupSystemAPI {
  pool: Popup[];
  add(x: number, y: number, t: string): void;
  clear(): void;
  updateAndDraw(): void;
}

/** createParticles の戻り値型 */
export interface ParticlesModule {
  particleSystem: ParticleSystemAPI;
  popups: PopupSystemAPI;
}
