/**
 * 連勝/連敗記録の保存・読み込み
 */
import type { StreakRecord } from '../../domain/difficulty-adjust';

const STORAGE_KEY = 'ah_streak_record';

/** 連勝/連敗記録を読み込む */
export function getStreakRecord(): StreakRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // 読み込み失敗時はデフォルト値
  }
  return { winStreak: 0, loseStreak: 0 };
}

/** 連勝/連敗記録を保存する */
export function saveStreakRecord(record: StreakRecord): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}
