// ============================================================================
// Deep Sea Interceptor - 実績の保存のテスト
// ============================================================================

import { loadAchievements, saveAchievements } from './achievement-storage';
import type { SavedAchievementData } from '../domain/types';

describe('loadAchievements', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('保存データがない場合は空の初期値を返すこと', () => {
    // Act
    const result = loadAchievements();

    // Assert
    expect(result.unlockedIds).toEqual([]);
    expect(result.lastUpdated).toBe(0);
  });

  it('保存データがある場合はパースして返すこと', () => {
    // Arrange
    const data: SavedAchievementData = {
      unlockedIds: ['first_sortie'],
      lastUpdated: 12345,
    };
    localStorage.setItem('deep_sea_interceptor_achievements', JSON.stringify(data));

    // Act
    const result = loadAchievements();

    // Assert
    expect(result.unlockedIds).toEqual(['first_sortie']);
    expect(result.lastUpdated).toBe(12345);
  });

  it.each(['null', '{}', '[]', '{"unlockedIds":"first_sortie"}'])('形の違うデータ %s の場合は初期値を返すこと', raw => {
    localStorage.setItem('deep_sea_interceptor_achievements', raw);

    expect(loadAchievements()).toEqual({ unlockedIds: [], lastUpdated: 0 });
  });

  it('不正なJSONの場合は初期値を返すこと', () => {
    // Arrange
    localStorage.setItem('deep_sea_interceptor_achievements', '{invalid json}');

    // Act
    const result = loadAchievements();

    // Assert
    expect(result.unlockedIds).toEqual([]);
    expect(result.lastUpdated).toBe(0);
  });
});

describe('saveAchievements', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('実績データをlocalStorageに保存できること', () => {
    // Arrange
    const data: SavedAchievementData = {
      unlockedIds: ['first_sortie', 'combo_master'],
      lastUpdated: Date.now(),
    };

    // Act
    saveAchievements(data);

    // Assert
    const stored = localStorage.getItem('deep_sea_interceptor_achievements');
    expect(stored).toBeDefined();
    const parsed = JSON.parse(stored!);
    expect(parsed.unlockedIds).toEqual(['first_sortie', 'combo_master']);
  });
});
