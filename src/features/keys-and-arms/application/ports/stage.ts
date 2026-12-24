/**
 * KEYS & ARMS — ステージ共通インターフェース
 */

/** ステージ共通インターフェース */
export interface Stage {
  init(): void;
  update(newBeat: boolean): void;
  draw(): void;
}
