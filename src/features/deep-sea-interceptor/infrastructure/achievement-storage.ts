// ============================================================================
// Deep Sea Interceptor - 実績の保存（localStorage）
// ============================================================================

import type { SavedAchievementData } from '../domain/types';

const STORAGE_KEY = 'deep_sea_interceptor_achievements';

/** localStorage から実績データを読み込み */
export function loadAchievements(): SavedAchievementData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved: Partial<SavedAchievementData> | null = raw ? JSON.parse(raw) : null;
    if (saved && Array.isArray(saved.unlockedIds)) {
      return { unlockedIds: saved.unlockedIds, lastUpdated: saved.lastUpdated ?? 0 };
    }
  } catch {
    // パースエラーは無視
  }
  return { unlockedIds: [], lastUpdated: 0 };
}

/** localStorage に実績データを保存 */
export function saveAchievements(data: SavedAchievementData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ストレージエラーは無視
  }
}
