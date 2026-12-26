import type { MutableRefObject } from 'react';
import type { GameState, ArtKey, EmoKey } from '../../../domain/types';
import type { RenderState } from '../use-game-engine';
import type { RngApi } from '../../../domain/rng';

/**
 * フェーズ間コールバック
 *
 * フェーズフック間の通信を一元管理する。
 * 各フックは直接互いを参照せず、このオブジェクトを経由する。
 *
 *   Running → endGame → Result
 *   Running → showPerks → Perk
 *   Running → showClear → Perk（EXTRA へ続ける）/ Result（終える）
 *   Perk → announce → Running
 */
export interface PhaseCallbacks {
  endGame: (cleared: boolean) => void;
  showPerks: () => void;
  showClear: () => void;
  announce: () => void;
}

// フェーズフック共有コンテキスト
export interface PhaseContext {
  gRef: MutableRefObject<GameState | null>;
  rsRef: MutableRefObject<RenderState>;
  rng: MutableRefObject<RngApi>;
  addTimer: (fn: () => void, ms: number) => void;
  clearTimers: () => void;
  patch: (partial: Partial<RenderState>) => void;
  syncGame: () => void;
  updArt: () => void;
  setArtTemp: (state: ArtKey, ms: number) => void;
  showPop: (lane: number, text: string) => void;
  clearSegs: () => void;
  laneMultiplier: (lane: number) => number;
  resolveArtKey: (lane: number) => ArtKey;
  resolveEmoKey: (g: GameState | null) => EmoKey;
}
