/**
 * event のテスト
 */
import { RANDOM_EVENTS, EVENT_CHANCE, EVENT_MIN_BATTLES } from './event';
import type { EventId } from '../types/event';

describe('constants/event', () => {
  describe('RANDOM_EVENTS（ランダムイベント）', () => {
    it('8種類のイベントが定義されている', () => {
      expect(RANDOM_EVENTS).toHaveLength(8);
    });

    it('各イベントにid, name, choices が揃っている', () => {
      RANDOM_EVENTS.forEach(ev => {
        expect(ev).toHaveProperty('id');
        expect(ev).toHaveProperty('name');
        expect(ev.choices.length).toBeGreaterThanOrEqual(2);
      });
    });
  });

  describe('EVENT_CHANCE', () => {
    it('イベント発生確率が0.3である', () => {
      expect(EVENT_CHANCE).toBe(0.3);
    });
  });

  describe('EVENT_MIN_BATTLES', () => {
    it('最低バトル数が1である', () => {
      expect(EVENT_MIN_BATTLES).toBe(1);
    });
  });
});

describe('イベント定数', () => {
  it('EVENT_CHANCEが0.3である', () => {
    expect(EVENT_CHANCE).toBe(0.3);
  });

  it('EVENT_MIN_BATTLESが1である', () => {
    expect(EVENT_MIN_BATTLES).toBe(1);
  });

  it('RANDOM_EVENTSが8種定義されている', () => {
    expect(RANDOM_EVENTS).toHaveLength(8);
  });

  it('各イベントに2〜3個の選択肢がある', () => {
    for (const evt of RANDOM_EVENTS) {
      expect(evt.choices.length).toBeGreaterThanOrEqual(2);
      expect(evt.choices.length).toBeLessThanOrEqual(3);
    }
  });

  it('全イベントIDがユニークである', () => {
    const ids = RANDOM_EVENTS.map(e => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('全イベントにsituationTextが定義されている', () => {
    for (const evt of RANDOM_EVENTS) {
      expect(typeof evt.situationText).toBe('string');
      expect(evt.situationText.length).toBeGreaterThan(0);
    }
  });
});

describe('イベントバランス調整', () => {
  /** ヘルパー: イベントIDで定数を検索 */
  const findEvent = (id: EventId) =>
    RANDOM_EVENTS.find(e => e.id === id)!;

  describe('迷い仲間（lost_ally）', () => {
    it('助ける側にHP消費リスク（damage効果）がある', () => {
      const evt = findEvent('lost_ally');
      const helpChoice = evt.choices.find(c => c.label.includes('助ける'))!;
      // 助ける側は複合効果 or ダメージリスクを含む
      expect(helpChoice.riskLevel).not.toBe('safe');
    });

    it('立ち去る側に小さな報酬がある', () => {
      const evt = findEvent('lost_ally');
      const leaveChoice = evt.choices.find(c => c.label.includes('立ち去る'))!;
      expect(leaveChoice.effect.type).not.toBe('nothing');
    });
  });

  describe('毒沼（poison_swamp）', () => {
    it('突っ切る側に報酬（stat_change）がある', () => {
      const evt = findEvent('poison_swamp');
      const rushChoice = evt.choices.find(c => c.label.includes('突っ切る'))!;
      // 効果がステータス変更であること（ダメージだけでなく報酬付き）
      expect(rushChoice.effect.type).toBe('stat_change');
    });
  });

  describe('獣の巣穴（beast_den）', () => {
    it('探索にhp_damageコストがある（ダメージリスク）', () => {
      const evt = findEvent('beast_den');
      const exploreChoice = evt.choices.find(c => c.label.includes('探索'))!;
      expect(exploreChoice.cost).toBeDefined();
      expect(exploreChoice.cost!.type).toBe('hp_damage');
    });

    it('見なかったことにする側に小報酬がある', () => {
      const evt = findEvent('beast_den');
      const ignoreChoice = evt.choices.find(c => c.label.includes('見なかった'))!;
      expect(ignoreChoice.effect.type).not.toBe('nothing');
    });
  });

  describe('星降る夜（starry_night）', () => {
    it('瞑想の回復量が40未満に調整されている', () => {
      const evt = findEvent('starry_night');
      const meditateChoice = evt.choices.find(c => c.label.includes('瞑想'))!;
      if (meditateChoice.effect.type === 'heal') {
        expect(meditateChoice.effect.amount).toBeLessThan(40);
      }
    });
  });

  describe('hp_damage コスト', () => {
    it('毒沼の突っ切るにhp_damageコストがある', () => {
      const evt = findEvent('poison_swamp');
      const rushChoice = evt.choices.find(c => c.label.includes('突っ切る'))!;
      expect(rushChoice.cost).toBeDefined();
      expect(rushChoice.cost!.type).toBe('hp_damage');
      expect(rushChoice.cost!.amount).toBeGreaterThan(0);
    });

    it('獣の巣穴の探索にhp_damageコストがある', () => {
      const evt = findEvent('beast_den');
      const exploreChoice = evt.choices.find(c => c.label.includes('探索'))!;
      expect(exploreChoice.cost).toBeDefined();
      expect(exploreChoice.cost!.type).toBe('hp_damage');
      expect(exploreChoice.cost!.amount).toBeGreaterThan(0);
    });
  });
});

describe('FB#5: bone_merchant コスト調整', () => {
  const bm = RANDOM_EVENTS.find(e => e.id === 'bone_merchant')!;

  it('小取引のコストが骨10に変更されている', () => {
    const small = bm.choices[0];
    expect(small.cost!.amount).toBe(10);
  });

  it('小取引の報酬がATK+4に変更されている', () => {
    const small = bm.choices[0];
    expect(small.effect).toEqual(expect.objectContaining({ type: 'stat_change', stat: 'atk', value: 4 }));
  });

  it('大取引のコストが骨25に変更されている', () => {
    const big = bm.choices[1];
    expect(big.cost!.amount).toBe(25);
  });

  it('大取引の報酬がATK+10に変更されている', () => {
    const big = bm.choices[1];
    expect(big.effect).toEqual(expect.objectContaining({ type: 'stat_change', stat: 'atk', value: 10 }));
  });

  it('ラベルテキストが更新されている', () => {
    expect(bm.choices[0].label).toBe('骨10で取引する');
    expect(bm.choices[1].label).toBe('骨25で大取引する');
  });
});
