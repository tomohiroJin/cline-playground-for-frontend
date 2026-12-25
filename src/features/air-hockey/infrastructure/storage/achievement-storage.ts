/**
 * 解除済み実績の保存・読み込み
 */
const STORAGE_KEY = 'air_hockey_achievements';

/**
 * 解除済み実績の ID リストを localStorage から読み込む
 */
export const getUnlockedAchievements = (): string[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    const parsed: unknown = JSON.parse(data);
    return Array.isArray(parsed) && parsed.every(id => typeof id === 'string') ? parsed : [];
  } catch {
    return [];
  }
};

/**
 * 解除済み実績の ID リストを localStorage に保存する
 */
export const saveUnlockedAchievements = (ids: string[]): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
};

/**
 * 実績をすべてクリアする
 */
export const clearAchievements = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};
