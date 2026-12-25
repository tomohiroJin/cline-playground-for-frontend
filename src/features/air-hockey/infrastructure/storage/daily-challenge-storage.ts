/**
 * デイリーチャレンジの結果の保存・読み込み
 */
import type { DailyChallengeResult } from '../../domain/daily-challenge';

const STORAGE_KEY = 'ah_daily_challenge';

/** 型ガード: DailyChallengeResult の構造を検証する */
const isDailyChallengeResult = (value: unknown): value is DailyChallengeResult => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.date === 'string' &&
    typeof candidate.isCleared === 'boolean' &&
    typeof candidate.playerScore === 'number' &&
    typeof candidate.cpuScore === 'number'
  );
};

/** 保存済みの結果をすべて読み込む（形の違うものは除く） */
const loadResults = (): Map<string, DailyChallengeResult> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) return new Map();
    return new Map(
      Object.entries(parsed).filter((entry): entry is [string, DailyChallengeResult] => isDailyChallengeResult(entry[1]))
    );
  } catch {
    return new Map();
  }
};

/** デイリーチャレンジの結果を読み込む */
export function getDailyChallengeResult(dateStr: string): DailyChallengeResult | undefined {
  return loadResults().get(dateStr);
}

/** クリアした日付をすべて返す */
export function getClearedDailyDates(): string[] {
  return [...loadResults().values()].filter(r => r.isCleared).map(r => r.date);
}

/** デイリーチャレンジの結果を保存する（クリアした日は、再戦で負けてもクリアのまま残す） */
export function saveDailyChallengeResult(result: DailyChallengeResult): void {
  const results = loadResults();
  if (results.get(result.date)?.isCleared && !result.isCleared) return;
  results.set(result.date, result);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(results)));
}
