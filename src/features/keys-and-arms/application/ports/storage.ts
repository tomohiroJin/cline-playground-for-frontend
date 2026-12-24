/**
 * KEYS & ARMS — ハイスコア保存の型定義
 */

/** ゲームストレージリポジトリのインターフェース */
export interface GameStorageRepository {
  /** ハイスコアを取得（保存されていない場合は 0） */
  getHighScore(): number;
  /** ハイスコアを保存 */
  setHighScore(score: number): void;
}
