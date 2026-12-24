import { DEFAULT_DEX_PROGRESS } from '../../domain/dex';
import { loadDexProgress, saveDexProgress, resetDexProgress, DEX_STORAGE_KEY } from './dex-progress-storage';
import type { DexProgress } from '../../domain/types';
import { getMockStorage, setupMockLocalStorage, teardownMockLocalStorage } from '../../test-helpers/mock-local-storage';

const mockStorage = getMockStorage();

beforeEach(() => {
  setupMockLocalStorage();
});

afterEach(() => {
  teardownMockLocalStorage();
});

describe('loadDexProgress', () => {
  it('localStorage にデータがない場合、デフォルト状態を返す', () => {
    // Act
    const progress = loadDexProgress();

    // Assert
    expect(progress).toEqual(DEFAULT_DEX_PROGRESS);
    expect(progress.unlockedCharacterIds).toContain('player');
    // ユウ・ソウタ・ケンジ・レンは初期ロック
    expect(progress.unlockedCharacterIds).not.toContain('yuu');
    expect(progress.unlockedCharacterIds).not.toContain('rookie');
    expect(progress.unlockedCharacterIds).not.toContain('regular');
    expect(progress.unlockedCharacterIds).not.toContain('ace');
    expect(progress.newlyUnlockedIds).toEqual([]);
  });

  it('localStorage から正常にデータを読み込む', () => {
    // Arrange
    const saved: DexProgress = {
      unlockedCharacterIds: ['player', 'hiro'],
      newlyUnlockedIds: ['hiro'],
    };
    mockStorage[DEX_STORAGE_KEY] = JSON.stringify(saved);

    // Act
    const progress = loadDexProgress();

    // Assert
    expect(progress).toEqual(saved);
    expect(progress.unlockedCharacterIds).toContain('hiro');
  });

  it('localStorage のデータが破損している場合、デフォルト状態を返す', () => {
    // Arrange
    mockStorage[DEX_STORAGE_KEY] = '{ invalid json';

    // Act
    const progress = loadDexProgress();

    // Assert
    expect(progress).toEqual(DEFAULT_DEX_PROGRESS);
  });

  it('localStorage のデータが不正な構造の場合、デフォルト状態を返す', () => {
    // Arrange
    mockStorage[DEX_STORAGE_KEY] = JSON.stringify({ foo: 'bar' });

    // Act
    const progress = loadDexProgress();

    // Assert
    expect(progress).toEqual(DEFAULT_DEX_PROGRESS);
  });
});

describe('saveDexProgress', () => {
  it('localStorage にデータを保存する', () => {
    // Arrange
    const progress: DexProgress = {
      unlockedCharacterIds: ['player', 'hiro'],
      newlyUnlockedIds: ['hiro'],
    };

    // Act
    saveDexProgress(progress);

    // Assert
    const stored = JSON.parse(mockStorage[DEX_STORAGE_KEY]);
    expect(stored).toEqual(progress);
  });
});

describe('resetDexProgress', () => {
  it('localStorage からデータを削除する', () => {
    // Arrange
    mockStorage[DEX_STORAGE_KEY] = JSON.stringify({ unlockedCharacterIds: [], newlyUnlockedIds: [] });

    // Act
    resetDexProgress();

    // Assert
    expect(mockStorage[DEX_STORAGE_KEY]).toBeUndefined();
  });
});
