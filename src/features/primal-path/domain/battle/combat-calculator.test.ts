/**
 * combat-calculator のテスト
 */
import {
  effATK,
  biomeBonus,
  calcEnvDmg,
  aliveAllies,
  deadAllies,
  scaleEnemy,
  calcPlayerAtk,
} from './combat-calculator';
import { makeRun } from '../../__tests__/test-helpers';
import { TB_DEFAULTS } from '../constants/tree';

describe('domain/battle/combat-calculator', () => {
  describe('effATK', () => {
    it('ATK × aM × dm を切り捨てで返す', () => {
      const run = makeRun({ atk: 10, aM: 1.5, dm: 1 });
      expect(effATK(run)).toBe(15);
    });

    it('dm倍率が反映される', () => {
      const run = makeRun({ atk: 10, aM: 1, dm: 2 });
      expect(effATK(run)).toBe(20);
    });
  });

  describe('aliveAllies / deadAllies', () => {
    it('生存仲間をフィルタする', () => {
      const al = [
        { n: 'A', hp: 10, mhp: 10, atk: 5, t: 'tech' as const, a: 1 },
        { n: 'B', hp: 0, mhp: 10, atk: 5, t: 'life' as const, a: 0 },
      ];
      expect(aliveAllies(al)).toHaveLength(1);
      expect(aliveAllies(al)[0].n).toBe('A');
      expect(deadAllies(al)).toHaveLength(1);
      expect(deadAllies(al)[0].n).toBe('B');
    });
  });

  describe('biomeBonus', () => {
    it('finalバイオームの場合1を返す', () => {
      expect(biomeBonus('final', { tech: 5, life: 5, rit: 5 })).toBe(1);
    });
  });

  describe('calcEnvDmg', () => {
    it('環境ダメージ設定がないバイオームの場合0を返す', () => {
      expect(calcEnvDmg('grassland', 1, { ...TB_DEFAULTS }, null)).toBe(0);
    });
  });

  describe('scaleEnemy', () => {
    it('HP/ATKをスケーリングする', () => {
      const e = scaleEnemy({ n: 'test', hp: 100, atk: 10, def: 5, bone: 1 }, 2, 1.5);
      expect(e.n).toBe('test');
      expect(e.hp).toBe(200);
      expect(e.mhp).toBe(200);
      expect(e.atk).toBe(15);
      expect(e.def).toBe(5);
    });

    it('追加スケール倍率を適用する', () => {
      const e = scaleEnemy({ n: 'test', hp: 100, atk: 10, def: 0, bone: 1 }, 1, 1, 2);
      expect(e.hp).toBe(200);
      expect(e.atk).toBe(20);
    });
  });

  describe('calcPlayerAtk', () => {
    it('基本的な攻撃ダメージを計算する', () => {
      const run = makeRun({ atk: 10, aM: 1, dm: 1, cr: 0, cBT: 'grassland' });
      // 乱数固定: クリティカルなし
      const result = calcPlayerAtk(run, () => 1);
      expect(result.crit).toBe(false);
      expect(result.dmg).toBeGreaterThan(0);
    });

    it('クリティカル発生時にダメージが増加する', () => {
      const run = makeRun({ atk: 10, aM: 1, dm: 1, cr: 1, cBT: 'grassland' });
      const result = calcPlayerAtk(run, () => 0);
      expect(result.crit).toBe(true);
    });
  });
});

describe('effATK', () => {
  it('実効ATKを計算する', () => {
    const run = makeRun({ atk: 10, aM: 2, dm: 1.5 });
    expect(effATK(run)).toBe(30); // floor(10 * 2 * 1.5) = 30
  });
});

describe('biomeBonus', () => {
  it('草原で生活が最高の場合ボーナスが発生する', () => {
    expect(biomeBonus('grassland', { tech: 1, life: 3, rit: 1 })).toBe(1.2);
  });

  it('氷河で技術が最高の場合ボーナスが発生する', () => {
    expect(biomeBonus('glacier', { tech: 3, life: 1, rit: 1 })).toBe(1.3);
  });

  it('fire山で儀式が最高の場合ボーナスが発生する', () => {
    expect(biomeBonus('volcano', { tech: 1, life: 1, rit: 3 })).toBe(1.3);
  });

  it('条件を満たさない場合1を返す', () => {
    expect(biomeBonus('grassland', { tech: 3, life: 1, rit: 1 })).toBe(1);
  });

  it('finalバイオームは常に1', () => {
    expect(biomeBonus('final', { tech: 3, life: 1, rit: 1 })).toBe(1);
  });
});

describe('calcEnvDmg', () => {
  it('草原では環境ダメージなし', () => {
    expect(calcEnvDmg('grassland', 1, TB_DEFAULTS, null)).toBe(0);
  });

  it('氷河で基本ダメージを計算する', () => {
    expect(calcEnvDmg('glacier', 1, TB_DEFAULTS, null)).toBe(3);
  });

  it('耐性で軽減する', () => {
    const tb = { ...TB_DEFAULTS, iR: 0.5 };
    expect(calcEnvDmg('glacier', 1, tb, null)).toBe(1);
  });

  it('tech覚醒で氷河免疫', () => {
    expect(calcEnvDmg('glacier', 1, TB_DEFAULTS, 'tech')).toBe(0);
  });
});

describe('scaleEnemy', () => {
  it('敵をスケーリングする', () => {
    const e = scaleEnemy({ n: 'テスト', hp: 100, atk: 10, def: 5, bone: 3 }, 2, 1.5, 1);
    expect(e.n).toBe('テスト');
    expect(e.hp).toBe(200);
    expect(e.mhp).toBe(200);
    expect(e.atk).toBe(15);
    expect(e.def).toBe(5);
    expect(e.bone).toBe(3);
  });
});
