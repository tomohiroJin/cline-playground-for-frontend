/**
 * KEYS & ARMS — ハイスコアと記録の保存のインメモリ実装（テスト用）
 */
import type { GameStorageRepository } from '../../application/ports/storage';
import { EMPTY_RECORDS } from '../../domain/records';
import type { GameRecords } from '../../domain/records';

/** インメモリ実装（テスト用） */
export function createInMemoryStorageRepository(
  initialHighScore = 0,
  initialRecords: GameRecords = EMPTY_RECORDS,
): GameStorageRepository {
  let highScore = initialHighScore;
  let records = initialRecords;
  return {
    getHighScore(): number {
      return highScore;
    },
    setHighScore(score: number): void {
      highScore = score;
    },
    getRecords(): GameRecords {
      return records;
    },
    setRecords(next: GameRecords): void {
      records = next;
    },
  };
}
