/**
 * storage のテスト
 */
import type { RunStats, AggregateStats } from '../domain/types/stats';
import { STATS_KEY, ACHIEVEMENTS_KEY, AGGREGATE_KEY, SAVE_KEY } from './storage-constants';
import { metaStorage, saveStorage } from './storage';
import type { SaveData } from '../domain/types/save';

function makeAggregateStats(overrides: Partial<AggregateStats> = {}): AggregateStats {
  return {
    totalRuns: 0,
    totalClears: 0,
    totalKills: 0,
    totalBoneEarned: 0,
    totalEvents: 0,
    clearedDifficulties: [],
    achievedAwakenings: [],
    achievedSynergiesTier1: [],
    achievedSynergiesTier2: [],
    clearedChallenges: [],
    treeCompletionRate: 0,
    lastBossDamageTaken: 0,
    ...overrides,
  };
}

describe('metaStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('RunStats', () => {
    it('保存・読込のラウンドトリップが正しく動作する', () => {
      const stats: RunStats[] = [{
        id: '1', date: '2026-01-01', result: 'victory', difficulty: 0,
        biomeCount: 3, totalKills: 10, maxDamage: 50,
        totalDamageDealt: 500, totalDamageTaken: 200,
        totalHealing: 100, evolutionCount: 8, synergyCount: 2,
        eventCount: 3, skillUsageCount: 5, boneEarned: 100,
        playtimeSeconds: 180, awakening: 'tech', challengeId: undefined,
        endlessWave: undefined,
      }];
      metaStorage.saveRunStats(stats);
      const loaded = metaStorage.loadRunStats();
      expect(loaded).toEqual(stats);
    });

    it('データがない場合は空配列を返す', () => {
      expect(metaStorage.loadRunStats()).toEqual([]);
    });

    it('最新50件のみ保持される', () => {
      const stats: RunStats[] = Array.from({ length: 60 }, (_, i) => ({
        id: String(i), date: '', result: 'victory' as const, difficulty: 0,
        biomeCount: 3, totalKills: 10, maxDamage: 50,
        totalDamageDealt: 500, totalDamageTaken: 200,
        totalHealing: 100, evolutionCount: 8, synergyCount: 2,
        eventCount: 3, skillUsageCount: 5, boneEarned: 100,
        playtimeSeconds: 180, awakening: undefined, challengeId: undefined,
        endlessWave: undefined,
      }));
      metaStorage.saveRunStats(stats);
      const loaded = metaStorage.loadRunStats();
      expect(loaded).toHaveLength(50);
      // 最新50件（末尾から50件）が保持される
      expect(loaded[0].id).toBe('10');
    });
  });

  describe('AchievementState', () => {
    it('保存・読込のラウンドトリップが正しく動作する', () => {
      const states = [
        { id: 'first_clear', unlocked: true, unlockedDate: '2026-01-01' },
        { id: 'clear_10', unlocked: false, unlockedDate: undefined },
      ];
      metaStorage.saveAchievements(states);
      const loaded = metaStorage.loadAchievements();
      expect(loaded).toEqual(states);
    });

    it('データがない場合は空配列を返す', () => {
      expect(metaStorage.loadAchievements()).toEqual([]);
    });
  });

  describe('AggregateStats', () => {
    it('保存・読込のラウンドトリップが正しく動作する', () => {
      const stats = makeAggregateStats({ totalRuns: 42, totalClears: 28 });
      metaStorage.saveAggregate(stats);
      const loaded = metaStorage.loadAggregate();
      expect(loaded).toEqual(stats);
    });

    it('データがない場合は初期値を返す', () => {
      const loaded = metaStorage.loadAggregate();
      expect(loaded.totalRuns).toBe(0);
      expect(loaded.totalClears).toBe(0);
      expect(loaded.clearedDifficulties).toEqual([]);
    });
  });

  describe('ストレージキー', () => {
    it('正しいキーが定義されている', () => {
      expect(STATS_KEY).toBe('primal-path-stats');
      expect(ACHIEVEMENTS_KEY).toBe('primal-path-achievements');
      expect(AGGREGATE_KEY).toBe('primal-path-aggregate');
    });
  });
});

describe('saveStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('save/loadのラウンドトリップが正しく動作する', () => {
    const data: SaveData = { bones: 100, tree: { atk1: 1 }, clears: 2, runs: 5, best: { 0: 1 }, loopCount: 0 };
    saveStorage.save(data);
    const loaded = saveStorage.load();
    expect(loaded).toEqual(data);
  });

  it('データがない場合nullを返す', () => {
    expect(saveStorage.load()).toBeNull();
  });

  it('正しいキーで保存する', () => {
    const data: SaveData = { bones: 0, tree: {}, clears: 0, runs: 0, best: {}, loopCount: 0 };
    saveStorage.save(data);
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('fresh()は新しいセーブデータを返す', () => {
    const f = saveStorage.fresh();
    expect(f.bones).toBe(0);
    expect(f.clears).toBe(0);
  });

  it('不正なJSONでもnullを返す', () => {
    localStorage.setItem(SAVE_KEY, '{invalid json');
    expect(saveStorage.load()).toBeNull();
  });
});
