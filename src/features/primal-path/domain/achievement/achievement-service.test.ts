/**
 * achievement-service のテスト
 */
import { checkAchievement } from './achievement-service';
import type { AchievementDef } from '../types/achievement';
import type { AggregateStats, RunStats } from '../types/stats';
import { ACHIEVEMENTS } from '../constants/achievement';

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

describe('domain/achievement/achievement-service', () => {
  const baseStats: AggregateStats = {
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
    lastBossDamageTaken: 0,
    treeCompletionRate: 0,
  };

  const baseRunStats: RunStats = {
    id: 'test',
    date: '2025-01-01',
    result: 'victory',
    difficulty: 0,
    biomeCount: 3,
    totalKills: 10,
    maxDamage: 100,
    totalDamageDealt: 500,
    totalDamageTaken: 200,
    totalHealing: 50,
    evolutionCount: 5,
    synergyCount: 2,
    eventCount: 1,
    skillUsageCount: 3,
    boneEarned: 50,
    playtimeSeconds: 300,
    awakening: undefined,
    challengeId: undefined,
    endlessWave: undefined,
  };

  describe('checkAchievement', () => {
    it('first_clear条件を勝利時に解除する', () => {
      const achievement: AchievementDef = {
        id: 'test_first_clear',
        name: 'テスト初クリア',
        description: '初クリア',
        condition: { type: 'first_clear' },
        icon: '🏆',
      };
      expect(checkAchievement(achievement, baseStats, baseRunStats)).toBe(true);
    });

    it('first_clear条件を敗北時には解除しない', () => {
      const achievement: AchievementDef = {
        id: 'test_first_clear',
        name: 'テスト初クリア',
        description: '初クリア',
        condition: { type: 'first_clear' },
        icon: '🏆',
      };
      expect(checkAchievement(achievement, baseStats, { ...baseRunStats, result: 'defeat' })).toBe(false);
    });

    it('total_kills条件をキル数が足りない場合に解除しない', () => {
      const achievement: AchievementDef = {
        id: 'test_kills',
        name: 'テストキル',
        description: '100体撃破',
        condition: { type: 'total_kills', count: 100 },
        icon: '💀',
      };
      expect(checkAchievement(achievement, { ...baseStats, totalKills: 50 }, baseRunStats)).toBe(false);
    });
  });
});

describe('checkAchievement', () => {
  const findAch = (id: string): AchievementDef =>
    ACHIEVEMENTS.find(a => a.id === id)!;

  describe('first_clear', () => {
    it('初勝利で解除される', () => {
      const stats = makeAggregateStats();
      const runStats: RunStats = {
        id: '1', date: '', result: 'victory', difficulty: 0,
        biomeCount: 3, totalKills: 10, maxDamage: 30,
        totalDamageDealt: 200, totalDamageTaken: 100,
        totalHealing: 0, evolutionCount: 5, synergyCount: 0,
        eventCount: 0, skillUsageCount: 0, boneEarned: 50,
        playtimeSeconds: 120, awakening: undefined, challengeId: undefined,
        endlessWave: undefined,
      };
      expect(checkAchievement(findAch('first_clear'), stats, runStats)).toBe(true);
    });

    it('敗北では解除されない', () => {
      const stats = makeAggregateStats();
      const runStats: RunStats = {
        id: '1', date: '', result: 'defeat', difficulty: 0,
        biomeCount: 1, totalKills: 3, maxDamage: 10,
        totalDamageDealt: 50, totalDamageTaken: 80,
        totalHealing: 0, evolutionCount: 2, synergyCount: 0,
        eventCount: 0, skillUsageCount: 0, boneEarned: 10,
        playtimeSeconds: 60, awakening: undefined, challengeId: undefined,
        endlessWave: undefined,
      };
      expect(checkAchievement(findAch('first_clear'), stats, runStats)).toBe(false);
    });
  });

  describe('clear_count', () => {
    it('10回クリアで解除される', () => {
      const stats = makeAggregateStats({ totalClears: 10 });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('clear_10'), stats, runStats)).toBe(true);
    });

    it('9回では解除されない', () => {
      const stats = makeAggregateStats({ totalClears: 9 });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('clear_10'), stats, runStats)).toBe(false);
    });
  });

  describe('clear_difficulty', () => {
    it('氷河期クリアで解除される', () => {
      const stats = makeAggregateStats({ clearedDifficulties: [0, 1] });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('clear_hard'), stats, runStats)).toBe(true);
    });
  });

  describe('all_difficulties_cleared', () => {
    it('全4難易度クリアで解除される', () => {
      const stats = makeAggregateStats({ clearedDifficulties: [0, 1, 2, 3] });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('all_difficulties'), stats, runStats)).toBe(true);
    });

    it('3難易度では解除されない', () => {
      const stats = makeAggregateStats({ clearedDifficulties: [0, 1, 2] });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('all_difficulties'), stats, runStats)).toBe(false);
    });
  });

  describe('all_awakenings', () => {
    it('全覚醒達成で解除される', () => {
      const stats = makeAggregateStats({ achievedAwakenings: ['tech', 'life', 'rit', 'bal'] });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('all_awakenings'), stats, runStats)).toBe(true);
    });
  });

  describe('max_damage', () => {
    it('100ダメージ以上で解除される', () => {
      const stats = makeAggregateStats();
      const runStats = { result: 'victory', maxDamage: 100 } as RunStats;
      expect(checkAchievement(findAch('big_damage'), stats, runStats)).toBe(true);
    });

    it('99ダメージでは解除されない', () => {
      const stats = makeAggregateStats();
      const runStats = { result: 'victory', maxDamage: 99 } as RunStats;
      expect(checkAchievement(findAch('big_damage'), stats, runStats)).toBe(false);
    });
  });

  describe('total_kills', () => {
    it('累計100撃破で解除される', () => {
      const stats = makeAggregateStats({ totalKills: 100 });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('mass_slayer'), stats, runStats)).toBe(true);
    });
  });

  describe('synergy_tier2', () => {
    it('火シナジーTier2達成で解除される', () => {
      const stats = makeAggregateStats({ achievedSynergiesTier2: ['fire'] });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('fire_master'), stats, runStats)).toBe(true);
    });
  });

  describe('all_synergies_tier1', () => {
    it('全シナジーTier1で解除される', () => {
      const stats = makeAggregateStats({
        achievedSynergiesTier1: ['fire', 'ice', 'regen', 'shield', 'hunt', 'spirit', 'tribe', 'wild'],
      });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('all_synergies'), stats, runStats)).toBe(true);
    });
  });

  describe('event_count', () => {
    it('累計10イベントで解除される', () => {
      const stats = makeAggregateStats({ totalEvents: 10 });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('event_explorer'), stats, runStats)).toBe(true);
    });
  });

  describe('speed_clear', () => {
    it('5分以内のクリアで解除される', () => {
      const stats = makeAggregateStats();
      const runStats = { result: 'victory', playtimeSeconds: 300 } as RunStats;
      expect(checkAchievement(findAch('speed_runner'), stats, runStats)).toBe(true);
    });

    it('敗北では解除されない', () => {
      const stats = makeAggregateStats();
      const runStats = { result: 'defeat', playtimeSeconds: 100 } as RunStats;
      expect(checkAchievement(findAch('speed_runner'), stats, runStats)).toBe(false);
    });
  });

  describe('bone_hoarder', () => {
    it('累計1000骨で解除される', () => {
      const stats = makeAggregateStats({ totalBoneEarned: 1000 });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('bone_collector'), stats, runStats)).toBe(true);
    });
  });

  describe('full_tree', () => {
    it('ツリー完成率100%で解除される', () => {
      const stats = makeAggregateStats({ treeCompletionRate: 1.0 });
      const runStats = { result: 'victory' } as RunStats;
      expect(checkAchievement(findAch('full_tree'), stats, runStats)).toBe(true);
    });
  });
});
