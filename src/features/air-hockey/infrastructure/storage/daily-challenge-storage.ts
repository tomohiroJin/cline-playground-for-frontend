/**
 * デイリーチャレンジの結果の保存・読み込み
 */
import type { DailyChallengeResult } from '../../domain/daily-challenge';

const STORAGE_KEY = 'ah_daily_challenge';

/** デイリーチャレンジの結果を読み込む */
export function getDailyChallengeResult(dateStr: string): DailyChallengeResult | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const results: Record<string, DailyChallengeResult> = JSON.parse(raw);
    return results[dateStr];
  } catch {
    return undefined;
  }
}

/** デイリーチャレンジの結果を保存する */
export function saveDailyChallengeResult(result: DailyChallengeResult): void {
  let results: Record<string, DailyChallengeResult> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) results = JSON.parse(raw);
  } catch {
    // パース失敗時は空オブジェクトで初期化
  }
  results[result.date] = result;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
}
