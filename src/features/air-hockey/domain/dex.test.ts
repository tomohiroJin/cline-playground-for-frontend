/**
 * アンロックシステム（dex.ts）のテスト
 * 解放の判定と既読の扱いを確かめる。保存は infrastructure/storage/dex-progress-storage.test.ts
 */
import { checkNewUnlocks, markAsViewed } from './dex';
import type { DexProgress } from './types';
import type { StoryProgress } from './story';

describe('checkNewUnlocks', () => {
  it('ストーリークリアで新規アンロック対象を返す', () => {
    // Arrange: ステージ 1-1 をクリア済み
    const storyProgress: StoryProgress = { clearedStages: ['1-1'] };
    const currentDexProgress: DexProgress = {
      unlockedCharacterIds: ['player'],
      newlyUnlockedIds: [],
    };

    // Act
    const newUnlocks = checkNewUnlocks(storyProgress, currentDexProgress);

    // Assert: ヒロがアンロックされる
    expect(newUnlocks).toEqual(['hiro']);
  });

  it('既にアンロック済みのキャラは返さない', () => {
    // Arrange: ステージ 1-1 クリア済み、ヒロはアンロック済み
    const storyProgress: StoryProgress = { clearedStages: ['1-1'] };
    const currentDexProgress: DexProgress = {
      unlockedCharacterIds: ['player', 'hiro'],
      newlyUnlockedIds: [],
    };

    // Act
    const newUnlocks = checkNewUnlocks(storyProgress, currentDexProgress);

    // Assert
    expect(newUnlocks).toEqual([]);
  });

  it('条件未達のキャラはアンロックされない', () => {
    // Arrange: ストーリー未クリア
    const storyProgress: StoryProgress = { clearedStages: [] };
    const currentDexProgress: DexProgress = {
      unlockedCharacterIds: ['player'],
      newlyUnlockedIds: [],
    };

    // Act
    const newUnlocks = checkNewUnlocks(storyProgress, currentDexProgress);

    // Assert
    expect(newUnlocks).toEqual([]);
  });

  it('複数ステージクリアで複数キャラをアンロックする', () => {
    // Arrange: ステージ 1-1, 1-2, 1-3 をクリア済み
    const storyProgress: StoryProgress = { clearedStages: ['1-1', '1-2', '1-3'] };
    const currentDexProgress: DexProgress = {
      unlockedCharacterIds: ['player'],
      newlyUnlockedIds: [],
    };

    // Act
    const newUnlocks = checkNewUnlocks(storyProgress, currentDexProgress);

    // Assert
    expect(newUnlocks).toContain('hiro');
    expect(newUnlocks).toContain('misaki');
    expect(newUnlocks).toContain('takuma');
    expect(newUnlocks).toHaveLength(3);
  });
});

describe('markAsViewed', () => {
  it('指定されたキャラIDを newlyUnlockedIds から除去する', () => {
    // Arrange
    const progress: DexProgress = {
      unlockedCharacterIds: ['player', 'hiro', 'misaki'],
      newlyUnlockedIds: ['hiro', 'misaki'],
    };

    // Act
    const updated = markAsViewed(progress, ['hiro']);

    // Assert
    expect(updated.newlyUnlockedIds).toEqual(['misaki']);
    // unlockedCharacterIds は変更なし
    expect(updated.unlockedCharacterIds).toEqual(progress.unlockedCharacterIds);
  });

  it('全ての未確認を既読にできる', () => {
    // Arrange
    const progress: DexProgress = {
      unlockedCharacterIds: ['player', 'hiro', 'misaki'],
      newlyUnlockedIds: ['hiro', 'misaki'],
    };

    // Act
    const updated = markAsViewed(progress, ['hiro', 'misaki']);

    // Assert
    expect(updated.newlyUnlockedIds).toEqual([]);
  });
});
