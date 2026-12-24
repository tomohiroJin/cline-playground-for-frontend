/**
 * 図鑑アンロックシステム（P2-02）
 *
 * キャラクター図鑑の初期状態・アンロック判定・既読処理を提供する。
 */
import type { DexProgress } from './types';
import type { StoryProgress } from './story';
import { DEX_ENTRIES } from './dex-data';

/** デフォルトの初期状態（初期解放キャラを含む） */
export const DEFAULT_DEX_PROGRESS: DexProgress = {
  unlockedCharacterIds: ['player'],
  newlyUnlockedIds: [],
};

/** デフォルト状態のコピーを生成する（参照共有を防ぐ） */
export const createDefaultProgress = (): DexProgress => ({
  unlockedCharacterIds: [...DEFAULT_DEX_PROGRESS.unlockedCharacterIds],
  newlyUnlockedIds: [...DEFAULT_DEX_PROGRESS.newlyUnlockedIds],
});

/**
 * ストーリー進行状態から新規アンロック対象を判定する
 * @returns 新しくアンロックされたキャラID の配列
 */
export const checkNewUnlocks = (
  storyProgress: StoryProgress,
  currentDexProgress: DexProgress
): string[] => {
  const newUnlocks: string[] = [];

  for (const entry of DEX_ENTRIES) {
    const { characterId } = entry.profile;
    const { unlockCondition } = entry;

    // 既にアンロック済みならスキップ
    if (currentDexProgress.unlockedCharacterIds.includes(characterId)) {
      continue;
    }

    // 初期解放キャラはここには来ない（DEFAULT_DEX_PROGRESS に含まれるため）
    if (unlockCondition.type === 'story-clear') {
      if (storyProgress.clearedStages.includes(unlockCondition.stageId)) {
        newUnlocks.push(characterId);
      }
    }
  }

  return newUnlocks;
};

/**
 * 新規アンロック通知を既読にする
 * @returns 更新後の DexProgress
 */
export const markAsViewed = (
  progress: DexProgress,
  characterIds: string[]
): DexProgress => ({
  ...progress,
  newlyUnlockedIds: progress.newlyUnlockedIds.filter(
    (id) => !characterIds.includes(id)
  ),
});
