/**
 * synergy-service のテスト
 */
import { calcSynergies, applySynergyBonuses } from './synergy-service';
import type { Evolution, SynergyTag, ActiveSynergy } from '../types/evolution';
import { SYNERGY_BONUSES } from '../constants/evolution';

/** タグ付き進化を生成する */
function mkEvo(tags: SynergyTag[]): Evolution {
  return { n: 'test', d: 'test', t: 'tech', r: 0, e: { atk: 1 }, tags };
}

describe('domain/evolution/synergy-service', () => {
  describe('calcSynergies', () => {
    it('タグが2つ以上の場合にシナジーが発動する', () => {
      const evos: Evolution[] = [
        { n: 'A', t: 'tech', e: { atk: 1 }, d: '', r: 0, tags: ['fire'] },
        { n: 'B', t: 'tech', e: { atk: 1 }, d: '', r: 0, tags: ['fire'] },
      ];
      const result = calcSynergies(evos);
      const fireSynergy = result.find(s => s.tag === 'fire');
      expect(fireSynergy).toBeDefined();
      expect(fireSynergy!.tier).toBe(1);
    });

    it('タグが3つ以上の場合にTier2になる', () => {
      const evos: Evolution[] = [
        { n: 'A', t: 'tech', e: { atk: 1 }, d: '', r: 0, tags: ['fire'] },
        { n: 'B', t: 'life', e: { atk: 1 }, d: '', r: 0, tags: ['fire'] },
        { n: 'C', t: 'rit', e: { atk: 1 }, d: '', r: 0, tags: ['fire'] },
      ];
      const result = calcSynergies(evos);
      const fireSynergy = result.find(s => s.tag === 'fire');
      expect(fireSynergy).toBeDefined();
      expect(fireSynergy!.tier).toBe(2);
    });

    it('タグがない進化はシナジーに影響しない', () => {
      const evos: Evolution[] = [
        { n: 'A', t: 'tech', e: { atk: 1 }, d: '', r: 0 },
      ];
      const result = calcSynergies(evos);
      expect(result).toEqual([]);
    });
  });

  describe('applySynergyBonuses', () => {
    it('シナジーがない場合はゼロボーナスを返す', () => {
      const result = applySynergyBonuses([]);
      expect(result.atkBonus).toBe(0);
      expect(result.defBonus).toBe(0);
      expect(result.burnMul).toBe(1);
    });
  });
});

describe('calcSynergies', () => {
  describe('タグ集計', () => {
    it('タグなしの進化ではシナジーが発動しない', () => {
      const evos: Evolution[] = [
        { n: 'a', d: '', t: 'tech', r: 0, e: { atk: 1 } },
        { n: 'b', d: '', t: 'life', r: 0, e: { def: 1 } },
      ];
      const result = calcSynergies(evos);
      expect(result).toHaveLength(0);
    });

    it('同タグ1個ではシナジーが発動しない', () => {
      const evos = [mkEvo(['fire']), mkEvo(['ice'])];
      const result = calcSynergies(evos);
      expect(result).toHaveLength(0);
    });

    it('同タグ2個でTier1シナジーが発動する', () => {
      const evos = [mkEvo(['fire']), mkEvo(['fire', 'ice'])];
      const result = calcSynergies(evos);
      const fireSyn = result.find(s => s.tag === 'fire');
      expect(fireSyn).toBeDefined();
      expect(fireSyn!.tier).toBe(1);
      expect(fireSyn!.count).toBe(2);
    });

    it('同タグ3個でTier2シナジーが発動する', () => {
      const evos = [mkEvo(['fire']), mkEvo(['fire']), mkEvo(['fire', 'ice'])];
      const result = calcSynergies(evos);
      const fireSyn = result.find(s => s.tag === 'fire');
      expect(fireSyn).toBeDefined();
      expect(fireSyn!.tier).toBe(2);
      expect(fireSyn!.count).toBe(3);
    });

    it('同タグ4個以上でもTier2のまま', () => {
      const evos = [mkEvo(['fire']), mkEvo(['fire']), mkEvo(['fire']), mkEvo(['fire'])];
      const result = calcSynergies(evos);
      const fireSyn = result.find(s => s.tag === 'fire');
      expect(fireSyn).toBeDefined();
      expect(fireSyn!.tier).toBe(2);
      expect(fireSyn!.count).toBe(4);
    });

    it('複数タグのシナジーが同時に発動する', () => {
      const evos = [
        mkEvo(['fire', 'hunt']),
        mkEvo(['fire', 'hunt']),
        mkEvo(['ice']),
        mkEvo(['ice']),
      ];
      const result = calcSynergies(evos);
      expect(result).toHaveLength(3); // fire, hunt, ice
      expect(result.find(s => s.tag === 'fire')?.tier).toBe(1);
      expect(result.find(s => s.tag === 'hunt')?.tier).toBe(1);
      expect(result.find(s => s.tag === 'ice')?.tier).toBe(1);
    });

    it('空の進化配列では空配列を返す', () => {
      expect(calcSynergies([])).toHaveLength(0);
    });

    it('複数Tier2シナジーが同時発動する', () => {
      const evos = [
        mkEvo(['fire', 'hunt']), mkEvo(['fire']), mkEvo(['fire']),
        mkEvo(['hunt']), mkEvo(['hunt']),
      ];
      const result = calcSynergies(evos);
      const fireSyn = result.find(s => s.tag === 'fire');
      const huntSyn = result.find(s => s.tag === 'hunt');
      expect(fireSyn!.tier).toBe(2);
      expect(fireSyn!.count).toBe(3);
      expect(huntSyn!.tier).toBe(2);
      expect(huntSyn!.count).toBe(3);
    });

    it('bonusNameが正しく設定される', () => {
      const evos = [mkEvo(['hunt']), mkEvo(['hunt'])];
      const result = calcSynergies(evos);
      const huntSyn = result.find(s => s.tag === 'hunt');
      expect(huntSyn).toBeDefined();
      const def = SYNERGY_BONUSES.find(b => b.tag === 'hunt');
      expect(huntSyn!.bonusName).toBe(def!.tier1.name);
    });

    it('Tier2ではTier2のbonusNameが設定される', () => {
      const evos = [mkEvo(['hunt']), mkEvo(['hunt']), mkEvo(['hunt'])];
      const result = calcSynergies(evos);
      const huntSyn = result.find(s => s.tag === 'hunt');
      const def = SYNERGY_BONUSES.find(b => b.tag === 'hunt');
      expect(huntSyn!.bonusName).toBe(def!.tier2.name);
    });
  });
});

describe('applySynergyBonuses', () => {
  it('シナジーなしではボーナスが0', () => {
    const result = applySynergyBonuses([]);
    expect(result.atkBonus).toBe(0);
    expect(result.defBonus).toBe(0);
    expect(result.hpBonus).toBe(0);
    expect(result.crBonus).toBe(0);
    expect(result.burnMul).toBe(1);
    expect(result.healBonusRatio).toBe(0);
    expect(result.allyAtkBonus).toBe(0);
    expect(result.allyHpBonus).toBe(0);
  });

  it('huntタグTier1でATK+8', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'hunt', count: 2, tier: 1, bonusName: '鋭い爪' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.atkBonus).toBe(8);
  });

  it('huntタグTier2でATK+15 会心+10', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'hunt', count: 3, tier: 2, bonusName: '捕食者の本能' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.atkBonus).toBe(15);
    expect(result.crBonus).toBe(10);
  });

  it('fireTier1で火傷ダメージ+30%', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'fire', count: 2, tier: 1, bonusName: '灼熱の魂' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.burnMul).toBeCloseTo(1.3);
  });

  it('fireTier2で火傷2倍+ATK+10', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'fire', count: 3, tier: 2, bonusName: '業火の化身' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.burnMul).toBeCloseTo(2.0);
    expect(result.atkBonus).toBe(10);
  });

  it('regenTier1でhealBonusRatio+0.5', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'regen', count: 2, tier: 1, bonusName: '生命の息吹' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.healBonusRatio).toBeCloseTo(0.5);
  });

  it('tribeTier1で仲間ATK+5', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'tribe', count: 2, tier: 1, bonusName: '部族の絆' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.allyAtkBonus).toBe(5);
  });

  it('tribeTier2で仲間ATK+12 仲間HP+15', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'tribe', count: 3, tier: 2, bonusName: '大部族の誇り' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.allyAtkBonus).toBe(12);
    expect(result.allyHpBonus).toBe(15);
  });

  it('複数シナジーのボーナスが加算される', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'hunt', count: 2, tier: 1, bonusName: '鋭い爪' },
      { tag: 'shield', count: 2, tier: 1, bonusName: '硬い皮膚' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.atkBonus).toBe(8);
    expect(result.defBonus).toBe(3);
  });

  it('iceTier1でDEF+5', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'ice', count: 2, tier: 1, bonusName: '凍てつく風' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.defBonus).toBe(5);
  });

  it('wildTier1で会心+5', () => {
    const synergies: ActiveSynergy[] = [
      { tag: 'wild', count: 2, tier: 1, bonusName: '野生の勘' },
    ];
    const result = applySynergyBonuses(synergies);
    expect(result.crBonus).toBe(5);
  });
});
