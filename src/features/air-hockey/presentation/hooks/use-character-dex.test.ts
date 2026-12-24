/**
 * useCharacterDex フックのテスト
 * P2-02: カスタムフックの検証
 */
import { renderHook, act } from '@testing-library/react';
import { useCharacterDex } from './use-character-dex';
import { DEFAULT_DEX_PROGRESS } from '../../domain/dex';
import { DEX_STORAGE_KEY } from '../../infrastructure/storage/dex-progress-storage';
import type { DexProgress } from '../../domain/types';
import type { StoryProgress } from '../../domain/story';
import { getVisibleDexEntries } from '../../domain/dex-data';
import {
  getMockStorage,
  setupMockLocalStorage,
  teardownMockLocalStorage,
} from '../../test-helpers/mock-local-storage';

const mockStorage = getMockStorage();

beforeEach(() => {
  setupMockLocalStorage();
});

afterEach(() => {
  teardownMockLocalStorage();
});

describe('useCharacterDex', () => {
  it('初期状態で初期解放キャラがアンロック済みになっている', () => {
    // Act
    const { result } = renderHook(() => useCharacterDex());

    // Assert
    expect(result.current.unlockedIds).toEqual(
      DEFAULT_DEX_PROGRESS.unlockedCharacterIds
    );
    expect(result.current.newlyUnlockedIds).toEqual([]);
    expect(result.current.dexEntries).toEqual(getVisibleDexEntries());
    expect(result.current.isUnlocked('player')).toBe(true);
    // ユウは隠しキャラのため初期ロック
    expect(result.current.isUnlocked('yuu')).toBe(false);
    expect(result.current.isUnlocked('hiro')).toBe(false);
  });

  it('checkAndUnlock でストーリークリア時にアンロックされる', () => {
    // Arrange
    const { result } = renderHook(() => useCharacterDex());
    const storyProgress: StoryProgress = { clearedStages: ['1-1'] };

    // Act
    let newUnlocks: string[] = [];
    act(() => {
      newUnlocks = result.current.checkAndUnlock(storyProgress);
    });

    // Assert
    expect(newUnlocks).toEqual(['hiro']);
    expect(result.current.unlockedIds).toContain('hiro');
    expect(result.current.newlyUnlockedIds).toContain('hiro');
    expect(result.current.isUnlocked('hiro')).toBe(true);
    // localStorage にも保存される
    const stored: DexProgress = JSON.parse(mockStorage[DEX_STORAGE_KEY]);
    expect(stored.unlockedCharacterIds).toContain('hiro');
  });

  it('markViewed で新規アンロック通知が消える', () => {
    // Arrange: ヒロがアンロック済み＋未確認状態
    const saved: DexProgress = {
      unlockedCharacterIds: ['player', 'hiro'],
      newlyUnlockedIds: ['hiro'],
    };
    mockStorage[DEX_STORAGE_KEY] = JSON.stringify(saved);
    const { result } = renderHook(() => useCharacterDex());

    // Act
    act(() => {
      result.current.markViewed(['hiro']);
    });

    // Assert
    expect(result.current.newlyUnlockedIds).toEqual([]);
    expect(result.current.getNewUnlockCount()).toBe(0);
  });

  it('completionRate が表示対象キャラのみで計算される', () => {
    // Arrange: デフォルトで1キャラ（player）アンロック
    const { result } = renderHook(() => useCharacterDex());

    // Assert: hidden キャラを除外した8件が母数
    // player(1) / visible(8)
    expect(result.current.dexEntries).toHaveLength(8);
    expect(result.current.completionRate).toBe(1 / 8);
  });

  it('getNewUnlockCount が未確認数を正しく返す', () => {
    // Arrange
    const saved: DexProgress = {
      unlockedCharacterIds: ['player', 'hiro', 'misaki'],
      newlyUnlockedIds: ['hiro', 'misaki'],
    };
    mockStorage[DEX_STORAGE_KEY] = JSON.stringify(saved);
    const { result } = renderHook(() => useCharacterDex());

    // Assert
    expect(result.current.getNewUnlockCount()).toBe(2);
  });

  it('同じ進行でもう一度判定しても、解放済みのキャラは返さない', () => {
    const { result } = renderHook(() => useCharacterDex());
    act(() => { result.current.checkAndUnlock({ clearedStages: ['1-1'] }); });
    let second: string[] = ['未実行'];
    act(() => { second = result.current.checkAndUnlock({ clearedStages: ['1-1'] }); });
    expect(second).toEqual([]);
  });

  it('既読にしても解放は残る', () => {
    const { result } = renderHook(() => useCharacterDex());
    act(() => { result.current.checkAndUnlock({ clearedStages: ['1-1'] }); });
    act(() => { result.current.markViewed(['hiro']); });
    expect(result.current.getNewUnlockCount()).toBe(0);
    expect(result.current.isUnlocked('hiro')).toBe(true);
  });

  it('1-2 で misaki、1-3 で takuma が解放される', () => {
    const { result } = renderHook(() => useCharacterDex());
    let unlocked: string[] = [];
    act(() => { unlocked = result.current.checkAndUnlock({ clearedStages: ['1-2', '1-3'] }); });
    expect(unlocked).toEqual(expect.arrayContaining(['misaki', 'takuma']));
  });
});
