/**
 * KEYS & ARMS — ハイスコアと記録の保存の型定義
 */
import type { GameRecords } from '../../domain/records';

/** ゲームストレージリポジトリのインターフェース */
export interface GameStorageRepository {
  /** ハイスコアを取得（保存されていない場合は 0） */
  getHighScore(): number;
  /** ハイスコアを保存 */
  setHighScore(score: number): void;
  /** 遊んだ記録を取得（保存されていない項目は空の値） */
  getRecords(): GameRecords;
  /** 遊んだ記録を保存 */
  setRecords(records: GameRecords): void;
}
