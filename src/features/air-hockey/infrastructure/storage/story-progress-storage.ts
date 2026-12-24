/**
 * ストーリー進行の保存・読み込み・リセット
 */
import type { StoryProgress } from '../../domain/story';

export const STORY_PROGRESS_KEY = 'ah_story_progress';

/** デフォルトのストーリー進行データ */
const DEFAULT_PROGRESS: StoryProgress = { clearedStages: [] };

/** 型ガード: StoryProgress の構造を検証する */
const isStoryProgress = (value: unknown): value is StoryProgress => {
  if (typeof value !== 'object' || value === null) return false;
  if (!('clearedStages' in value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    Array.isArray(candidate.clearedStages) &&
    candidate.clearedStages.every((item: unknown) => typeof item === 'string')
  );
};

/** ストーリー進行を読み込む（localStorage 破損時はフォールバック） */
export const loadStoryProgress = (): StoryProgress => {
  const raw = localStorage.getItem(STORY_PROGRESS_KEY);
  if (!raw) return { ...DEFAULT_PROGRESS };

  try {
    const parsed: unknown = JSON.parse(raw);
    return isStoryProgress(parsed) ? parsed : { ...DEFAULT_PROGRESS };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
};

/** ストーリー進行を保存する */
export const saveStoryProgress = (progress: StoryProgress): void => {
  localStorage.setItem(STORY_PROGRESS_KEY, JSON.stringify(progress));
};

/** ストーリー進行をリセットする */
export const resetStoryProgress = (): void => {
  localStorage.removeItem(STORY_PROGRESS_KEY);
};
