/**
 * 連勝/連敗記録の保存・読み込み
 */
import type { StreakRecord } from '../../domain/difficulty-adjust';

const STORAGE_KEY = 'ah_streak_record';

/** 型ガード: StreakRecord の構造を検証する */
const isStreakRecord = (value: unknown): value is StreakRecord => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.winStreak === 'number' && typeof candidate.loseStreak === 'number';
};

/** 連勝/連敗記録を読み込む（形の違うデータは初期値に戻す） */
export function getStreakRecord(): StreakRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : undefined;
    if (isStreakRecord(parsed)) return parsed;
  } catch {
    // 読み込み失敗時はデフォルト値
  }
  return { winStreak: 0, loseStreak: 0 };
}

/** 連勝/連敗記録を保存する */
export function saveStreakRecord(record: StreakRecord): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}
