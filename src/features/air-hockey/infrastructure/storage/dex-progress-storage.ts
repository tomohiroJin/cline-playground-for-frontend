/**
 * 図鑑進行の保存・読み込み・リセット
 */
import { createDefaultProgress } from '../../domain/dex';
import type { DexProgress } from '../../domain/types';

export const DEX_STORAGE_KEY = 'ah_dex_progress';

/** 型ガード: DexProgress の構造を検証する */
const isDexProgress = (value: unknown): value is DexProgress => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    Array.isArray(candidate.unlockedCharacterIds) &&
    candidate.unlockedCharacterIds.every(
      (item: unknown) => typeof item === 'string'
    ) &&
    Array.isArray(candidate.newlyUnlockedIds) &&
    candidate.newlyUnlockedIds.every(
      (item: unknown) => typeof item === 'string'
    )
  );
};

/** localStorage から図鑑進行を読み込む（破損時はデフォルト値を返す） */
export const loadDexProgress = (): DexProgress => {
  const raw = localStorage.getItem(DEX_STORAGE_KEY);
  if (!raw) return createDefaultProgress();

  try {
    const parsed: unknown = JSON.parse(raw);
    return isDexProgress(parsed) ? parsed : createDefaultProgress();
  } catch {
    return createDefaultProgress();
  }
};

/** localStorage に図鑑進行を保存する */
export const saveDexProgress = (progress: DexProgress): void => {
  localStorage.setItem(DEX_STORAGE_KEY, JSON.stringify(progress));
};

/** 図鑑進行をリセットする */
export const resetDexProgress = (): void => {
  localStorage.removeItem(DEX_STORAGE_KEY);
};
