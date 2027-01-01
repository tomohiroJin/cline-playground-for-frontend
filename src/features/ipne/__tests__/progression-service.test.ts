/**
 * 成長システムのテスト
 */
import { GAME_BALANCE } from '../domain/config/game-balance';
import {
  KILL_COUNT_TABLE,
  LEVEL_UP_CHOICES,
  STAT_LIMITS,
  shouldLevelUp,
  applyLevelUpChoice,
  canChooseStat,
  getNextKillsRequired,
  applyStageReward,
  canChooseReward,
} from '../domain/services/progression-service';
import { PlayerStats, StatType } from '../domain/types/player';
import { aPlayer } from './builders/player-builder';

describe('progression', () => {
  describe('KILL_COUNT_TABLE', () => {
    test('各レベルの必要累計撃破数が正しいこと', () => {
      // ステージ1（maxLevel=10）
      expect(KILL_COUNT_TABLE[1]).toBe(0);     // 初期状態
      expect(KILL_COUNT_TABLE[2]).toBe(1);     // 1体撃破でLv2
      expect(KILL_COUNT_TABLE[3]).toBe(2);     // 2体撃破でLv3
      expect(KILL_COUNT_TABLE[4]).toBe(4);     // 4体撃破でLv4
      expect(KILL_COUNT_TABLE[5]).toBe(6);     // 6体撃破でLv5
      expect(KILL_COUNT_TABLE[6]).toBe(8);     // 8体撃破でLv6
      expect(KILL_COUNT_TABLE[7]).toBe(10);    // 10体撃破でLv7
      expect(KILL_COUNT_TABLE[8]).toBe(13);    // 13体撃破でLv8
      expect(KILL_COUNT_TABLE[9]).toBe(16);    // 16体撃破でLv9
      expect(KILL_COUNT_TABLE[10]).toBe(20);   // 20体撃破でLv10
      // ステージ2（maxLevel=13）
      expect(KILL_COUNT_TABLE[11]).toBe(25);   // 累計25体でLv11
      expect(KILL_COUNT_TABLE[12]).toBe(31);   // 累計31体でLv12
      expect(KILL_COUNT_TABLE[13]).toBe(38);   // 累計38体でLv13
      // ステージ3（maxLevel=16）
      expect(KILL_COUNT_TABLE[14]).toBe(46);   // 累計46体でLv14
      expect(KILL_COUNT_TABLE[15]).toBe(55);   // 累計55体でLv15
      expect(KILL_COUNT_TABLE[16]).toBe(65);   // 累計65体でLv16
      // ステージ4（maxLevel=19）
      expect(KILL_COUNT_TABLE[17]).toBe(76);   // 累計76体でLv17
      expect(KILL_COUNT_TABLE[18]).toBe(88);   // 累計88体でLv18
      expect(KILL_COUNT_TABLE[19]).toBe(101);  // 累計101体でLv19
      // ステージ5（maxLevel=22）
      expect(KILL_COUNT_TABLE[20]).toBe(116);  // 累計116体でLv20
      expect(KILL_COUNT_TABLE[21]).toBe(132);  // 累計132体でLv21
      expect(KILL_COUNT_TABLE[22]).toBe(150);  // 累計150体でLv22
    });
  });

  describe('shouldLevelUp', () => {
    test('撃破数が足りるとレベルアップ可能であること', () => {
      expect(shouldLevelUp(1, 1)).toBe(true);  // Lv1, 1体撃破 → Lv2へ
      expect(shouldLevelUp(2, 2)).toBe(true);  // Lv2, 2体撃破 → Lv3へ
    });

    test('撃破数が足りないとレベルアップ不可であること', () => {
      expect(shouldLevelUp(1, 0)).toBe(false); // Lv1, 0体撃破
      expect(shouldLevelUp(3, 3)).toBe(false); // Lv3, 3体撃破（4必要）
    });

    test('最大レベルではレベルアップ不可であること', () => {
      expect(shouldLevelUp(22, 300)).toBe(false);
    });
  });

  describe('applyLevelUpChoice', () => {
    const baseStats: PlayerStats = {
      attackPower: 2,
      attackRange: 1,
      moveSpeed: 4,
      attackSpeed: 1.0,
      healBonus: 0,
    };

    test('攻撃力上昇が正しいこと（+1）', () => {
      const result = applyLevelUpChoice(baseStats, StatType.ATTACK_POWER);
      expect(result.attackPower).toBe(3);
    });

    test('攻撃距離上昇が正しいこと（+1）', () => {
      const result = applyLevelUpChoice(baseStats, StatType.ATTACK_RANGE);
      expect(result.attackRange).toBe(2);
    });

    test('移動速度上昇が正しいこと（+1）', () => {
      const result = applyLevelUpChoice(baseStats, StatType.MOVE_SPEED);
      expect(result.moveSpeed).toBe(5);
    });

    test('攻撃速度上昇が正しいこと（-0.1）', () => {
      const result = applyLevelUpChoice(baseStats, StatType.ATTACK_SPEED);
      expect(result.attackSpeed).toBeCloseTo(0.9);
    });

    test('回復量上昇が正しいこと（+1）', () => {
      const result = applyLevelUpChoice(baseStats, StatType.HEAL_BONUS);
      expect(result.healBonus).toBe(1);
    });
  });

  describe('攻撃速度の浮動小数累積誤差（toBe で厳密一致を要求）', () => {
    const baseStats: PlayerStats = {
      attackPower: 2,
      attackRange: 1,
      moveSpeed: 4,
      attackSpeed: 1.0,
      healBonus: 0,
    };

    const applyAttackSpeed = (stats: PlayerStats, times: number): PlayerStats => {
      let current = stats;
      for (let i = 0; i < times; i++) {
        current = applyLevelUpChoice(current, StatType.ATTACK_SPEED);
      }
      return current;
    };

    test('攻撃速度を3回上げても 0.7 ちょうど（累積誤差なし）', () => {
      const result = applyAttackSpeed(baseStats, 3);
      // 修正前は 0.7000000000000001 となり toBe(0.7) で失敗する
      expect(result.attackSpeed).toBe(0.7);
    });

    test('攻撃速度を5回上げると下限 0.5 ちょうど', () => {
      const result = applyAttackSpeed(baseStats, 5);
      expect(result.attackSpeed).toBe(0.5);
    });

    test('下限到達後（0.5）は誤差なくこれ以上選べない', () => {
      const atLimit = applyAttackSpeed(baseStats, 5);
      expect(atLimit.attackSpeed).toBe(0.5);
      expect(canChooseStat(atLimit, StatType.ATTACK_SPEED)).toBe(false);
    });

    test('ステージ報酬の攻撃速度を3回上げても 0.7 ちょうど', () => {
      let player = aPlayer().withStats({ attackSpeed: 1.0 }).build();
      for (let i = 0; i < 3; i++) {
        player = applyStageReward(player, 'attack_speed');
      }
      expect(player.stats.attackSpeed).toBe(0.7);
    });
  });

  describe('canChooseStat', () => {
    test('上限未達の能力は選択可能であること', () => {
      const stats: PlayerStats = {
        attackPower: 5,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: 0,
      };
      expect(canChooseStat(stats, StatType.ATTACK_POWER)).toBe(true);
      expect(canChooseStat(stats, StatType.ATTACK_RANGE)).toBe(true);
      expect(canChooseStat(stats, StatType.MOVE_SPEED)).toBe(true);
      expect(canChooseStat(stats, StatType.ATTACK_SPEED)).toBe(true);
      expect(canChooseStat(stats, StatType.HEAL_BONUS)).toBe(true);
    });

    test('攻撃距離が上限（3）に達すると選択不可であること', () => {
      const stats: PlayerStats = {
        attackPower: 5,
        attackRange: 3,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: 0,
      };
      expect(canChooseStat(stats, StatType.ATTACK_RANGE)).toBe(false);
    });

    test('移動速度が上限（8）に達すると選択不可であること', () => {
      const stats: PlayerStats = {
        attackPower: 5,
        attackRange: 1,
        moveSpeed: 8,
        attackSpeed: 1.0,
        healBonus: 0,
      };
      expect(canChooseStat(stats, StatType.MOVE_SPEED)).toBe(false);
    });

    test('攻撃速度が上限（0.5）に達すると選択不可であること', () => {
      const stats: PlayerStats = {
        attackPower: 5,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: 0.5,
        healBonus: 0,
      };
      expect(canChooseStat(stats, StatType.ATTACK_SPEED)).toBe(false);
    });

    test('回復量が上限（5）に達すると選択不可であること', () => {
      const stats: PlayerStats = {
        attackPower: 5,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: 5,
      };
      expect(canChooseStat(stats, StatType.HEAL_BONUS)).toBe(false);
    });

    test('攻撃力が上限に達したら選択できないこと', () => {
      const stats: PlayerStats = {
        attackPower: GAME_BALANCE.player.statLimits.attackPower,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: 0,
      };
      expect(canChooseStat(stats, StatType.ATTACK_POWER)).toBe(false);
      expect(canChooseStat({ ...stats, attackPower: stats.attackPower - 1 }, StatType.ATTACK_POWER)).toBe(true);
      expect(applyLevelUpChoice(stats, StatType.ATTACK_POWER).attackPower).toBe(stats.attackPower);
    });
  });

  describe('getNextKillsRequired', () => {
    test('次レベルまでの必要撃破数を返すこと', () => {
      expect(getNextKillsRequired(1, 0)).toBe(1);  // Lv1, 0体 → あと1体
      expect(getNextKillsRequired(3, 3)).toBe(1);  // Lv3, 3体 → あと1体（4-3）
      expect(getNextKillsRequired(10, 22)).toBe(3); // Lv10, 22体 → あと3体（25-22）
    });

    test('最大レベルでは0を返すこと', () => {
      expect(getNextKillsRequired(22, 150)).toBe(0);
    });
  });

  describe('LEVEL_UP_CHOICES', () => {
    test('5つの選択肢が定義されていること', () => {
      expect(LEVEL_UP_CHOICES.length).toBe(5);
    });

    test('各選択肢に正しい能力が設定されていること', () => {
      const stats = LEVEL_UP_CHOICES.map(c => c.stat);
      expect(stats).toContain(StatType.ATTACK_POWER);
      expect(stats).toContain(StatType.ATTACK_RANGE);
      expect(stats).toContain(StatType.MOVE_SPEED);
      expect(stats).toContain(StatType.ATTACK_SPEED);
      expect(stats).toContain(StatType.HEAL_BONUS);
    });
  });

  describe('applyLevelUpChoice（上限テスト）', () => {
    test('攻撃距離が上限に達している場合、上限を超えないこと', () => {
      // Arrange
      const stats: PlayerStats = {
        attackPower: 2,
        attackRange: STAT_LIMITS[StatType.ATTACK_RANGE]!,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: 0,
      };

      // Act
      const result = applyLevelUpChoice(stats, StatType.ATTACK_RANGE);

      // Assert
      expect(result.attackRange).toBe(STAT_LIMITS[StatType.ATTACK_RANGE]);
    });

    test('移動速度が上限に達している場合、上限を超えないこと', () => {
      const stats: PlayerStats = {
        attackPower: 2,
        attackRange: 1,
        moveSpeed: STAT_LIMITS[StatType.MOVE_SPEED]!,
        attackSpeed: 1.0,
        healBonus: 0,
      };

      const result = applyLevelUpChoice(stats, StatType.MOVE_SPEED);

      expect(result.moveSpeed).toBe(STAT_LIMITS[StatType.MOVE_SPEED]);
    });

    test('攻撃速度が上限に達している場合、上限を超えないこと', () => {
      const stats: PlayerStats = {
        attackPower: 2,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: STAT_LIMITS[StatType.ATTACK_SPEED]!,
        healBonus: 0,
      };

      const result = applyLevelUpChoice(stats, StatType.ATTACK_SPEED);

      expect(result.attackSpeed).toBe(STAT_LIMITS[StatType.ATTACK_SPEED]);
    });

    test('回復量が上限に達している場合、上限を超えないこと', () => {
      const stats: PlayerStats = {
        attackPower: 2,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: STAT_LIMITS[StatType.HEAL_BONUS]!,
      };

      const result = applyLevelUpChoice(stats, StatType.HEAL_BONUS);

      expect(result.healBonus).toBe(STAT_LIMITS[StatType.HEAL_BONUS]);
    });

    test('存在しない能力タイプの場合、ステータスが変化しないこと', () => {
      const stats: PlayerStats = {
        attackPower: 2,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: 0,
      };

      // 存在しない型をキャストして渡す
      const result = applyLevelUpChoice(stats, 'unknown_stat' as unknown as typeof StatType.ATTACK_POWER);

      expect(result).toEqual(stats);
    });

    test('元のステータスオブジェクトが変更されないこと（不変性）', () => {
      const stats: PlayerStats = {
        attackPower: 2,
        attackRange: 1,
        moveSpeed: 4,
        attackSpeed: 1.0,
        healBonus: 0,
      };

      const result = applyLevelUpChoice(stats, StatType.ATTACK_POWER);

      // 元のオブジェクトが変更されていないことを確認
      expect(stats.attackPower).toBe(2);
      expect(result.attackPower).toBe(3);
      expect(result).not.toBe(stats);
    });
  });

  describe('getNextKillsRequired（エッジケース）', () => {
    test('撃破数が次レベル要件を超えている場合は0を返すこと', () => {
      // Lv1で撃破数10（Lv2には1体必要）
      expect(getNextKillsRequired(1, 10)).toBe(0);
    });
  });

  describe('applyStageReward', () => {
    test('max_hp報酬でmaxHpとhpが+5されること', () => {
      // Arrange
      const player = aPlayer().withHp(15, 20).build();

      // Act
      const result = applyStageReward(player, 'max_hp');

      // Assert
      expect(result.maxHp).toBe(25);
      expect(result.hp).toBe(20);
    });

    test('attack_power報酬で攻撃力が+1されること', () => {
      const player = aPlayer().withStats({ attackPower: 3 }).build();

      const result = applyStageReward(player, 'attack_power');

      expect(result.stats.attackPower).toBe(4);
    });

    test('attack_range報酬で攻撃距離が+1されること', () => {
      const player = aPlayer().withStats({ attackRange: 1 }).build();

      const result = applyStageReward(player, 'attack_range');

      expect(result.stats.attackRange).toBe(2);
    });

    test('attack_range報酬が上限を超えないこと', () => {
      const player = aPlayer().withStats({ attackRange: STAT_LIMITS[StatType.ATTACK_RANGE]! }).build();

      const result = applyStageReward(player, 'attack_range');

      expect(result.stats.attackRange).toBe(STAT_LIMITS[StatType.ATTACK_RANGE]);
    });

    test('move_speed報酬で移動速度が+1されること', () => {
      const player = aPlayer().withStats({ moveSpeed: 4 }).build();

      const result = applyStageReward(player, 'move_speed');

      expect(result.stats.moveSpeed).toBe(5);
    });

    test('move_speed報酬が上限を超えないこと', () => {
      const player = aPlayer().withStats({ moveSpeed: STAT_LIMITS[StatType.MOVE_SPEED]! }).build();

      const result = applyStageReward(player, 'move_speed');

      expect(result.stats.moveSpeed).toBe(STAT_LIMITS[StatType.MOVE_SPEED]);
    });

    test('attack_speed報酬で攻撃速度が-0.1されること', () => {
      const player = aPlayer().withStats({ attackSpeed: 1.0 }).build();

      const result = applyStageReward(player, 'attack_speed');

      expect(result.stats.attackSpeed).toBeCloseTo(0.9);
    });

    test('attack_speed報酬が上限を超えないこと', () => {
      const player = aPlayer().withStats({ attackSpeed: STAT_LIMITS[StatType.ATTACK_SPEED]! }).build();

      const result = applyStageReward(player, 'attack_speed');

      expect(result.stats.attackSpeed).toBe(STAT_LIMITS[StatType.ATTACK_SPEED]);
    });

    test('heal_bonus報酬で回復量が+1されること', () => {
      const player = aPlayer().withStats({ healBonus: 2 }).build();

      const result = applyStageReward(player, 'heal_bonus');

      expect(result.stats.healBonus).toBe(3);
    });

    test('heal_bonus報酬が上限を超えないこと', () => {
      const player = aPlayer().withStats({ healBonus: STAT_LIMITS[StatType.HEAL_BONUS]! }).build();

      const result = applyStageReward(player, 'heal_bonus');

      expect(result.stats.healBonus).toBe(STAT_LIMITS[StatType.HEAL_BONUS]);
    });

    test('元のプレイヤーオブジェクトが変更されないこと（不変性）', () => {
      const player = aPlayer().withHp(20, 20).withStats({ attackPower: 3 }).build();

      const result = applyStageReward(player, 'attack_power');

      expect(player.stats.attackPower).toBe(3);
      expect(result.stats.attackPower).toBe(4);
      expect(result).not.toBe(player);
      expect(result.stats).not.toBe(player.stats);
    });
  });

  describe('canChooseReward', () => {
    test('max_hp報酬は常に選択可能であること', () => {
      const player = aPlayer().build();

      expect(canChooseReward(player, 'max_hp')).toBe(true);
    });

    test('attack_power報酬は攻撃力の上限に達したら選択できないこと', () => {
      const { attackPower } = GAME_BALANCE.player.statLimits;

      expect(canChooseReward(aPlayer().withStats({ attackPower: attackPower - 1 }).build(), 'attack_power')).toBe(true);
      expect(canChooseReward(aPlayer().withStats({ attackPower }).build(), 'attack_power')).toBe(false);
    });

    test('attack_range報酬が上限未満なら選択可能であること', () => {
      const player = aPlayer().withStats({ attackRange: 1 }).build();

      expect(canChooseReward(player, 'attack_range')).toBe(true);
    });

    test('attack_range報酬が上限に達すると選択不可であること', () => {
      const player = aPlayer().withStats({ attackRange: STAT_LIMITS[StatType.ATTACK_RANGE]! }).build();

      expect(canChooseReward(player, 'attack_range')).toBe(false);
    });

    test('move_speed報酬が上限に達すると選択不可であること', () => {
      const player = aPlayer().withStats({ moveSpeed: STAT_LIMITS[StatType.MOVE_SPEED]! }).build();

      expect(canChooseReward(player, 'move_speed')).toBe(false);
    });

    test('attack_speed報酬が上限に達すると選択不可であること', () => {
      const player = aPlayer().withStats({ attackSpeed: STAT_LIMITS[StatType.ATTACK_SPEED]! }).build();

      expect(canChooseReward(player, 'attack_speed')).toBe(false);
    });

    test('heal_bonus報酬が上限に達すると選択不可であること', () => {
      const player = aPlayer().withStats({ healBonus: STAT_LIMITS[StatType.HEAL_BONUS]! }).build();

      expect(canChooseReward(player, 'heal_bonus')).toBe(false);
    });
  });

  describe('STAT_LIMITS', () => {
    test('各能力値の上限が定義されていること', () => {
      expect(STAT_LIMITS[StatType.ATTACK_RANGE]).toBeDefined();
      expect(STAT_LIMITS[StatType.MOVE_SPEED]).toBeDefined();
      expect(STAT_LIMITS[StatType.ATTACK_SPEED]).toBeDefined();
      expect(STAT_LIMITS[StatType.HEAL_BONUS]).toBeDefined();
    });

    test('ATTACK_POWERにも上限が定義されていること', () => {
      expect(STAT_LIMITS[StatType.ATTACK_POWER]).toBeDefined();
    });
  });
});
