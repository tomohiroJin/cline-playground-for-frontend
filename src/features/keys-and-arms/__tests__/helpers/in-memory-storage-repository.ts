/**
 * KEYS & ARMS — ハイスコア保存のインメモリ実装（テスト用）
 */
import type { GameStorageRepository } from '../../application/ports/storage';

/** インメモリ実装（テスト用） */
export function createInMemoryStorageRepository(
  initialHighScore = 0,
): GameStorageRepository {
  let highScore = initialHighScore;
  return {
    getHighScore(): number {
      return highScore;
    },
    setHighScore(score: number): void {
      highScore = score;
    },
  };
}
