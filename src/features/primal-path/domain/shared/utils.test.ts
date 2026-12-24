/**
 * utils のテスト
 */
import { clamp, mkPopup, getSnap, applyStatFx, deepCloneRun } from './utils';
import { makeRun } from '../../__tests__/test-helpers';
import type { StatSnapshot } from '../types/common';

describe('domain/shared/utils', () => {
  describe('clamp', () => {
    it('値が範囲内の場合そのまま返す', () => {
      expect(clamp(5, 0, 10)).toBe(5);
    });

    it('値が下限未満の場合下限を返す', () => {
      expect(clamp(-1, 0, 10)).toBe(0);
    });

    it('値が上限超過の場合上限を返す', () => {
      expect(clamp(15, 0, 10)).toBe(10);
    });
  });

  describe('mkPopup', () => {
    it('通常ダメージポップアップを生成する', () => {
      const p = mkPopup(10, false, false);
      expect(p.v).toBe(10);
      expect(p.cl).toBe('#ffffff');
      expect(p.fs).toBe(15);
    });

    it('クリティカルダメージポップアップを生成する', () => {
      const p = mkPopup(20, true, false);
      expect(p.cl).toBe('#ff3030');
      expect(p.fs).toBe(24);
    });

    it('回復ポップアップを生成する', () => {
      const p = mkPopup(15, false, true);
      expect(p.cl).toBe('#50ff90');
      expect(p.fs).toBe(16);
    });
  });

  describe('getSnap', () => {
    it('RunStateから8つのステータスキーを抽出する', () => {
      const run = makeRun({ atk: 10, mhp: 100, hp: 80, def: 5, cr: 0.1, aM: 1.5, burn: 1, bb: 3 });
      const snap = getSnap(run);
      expect(snap).toEqual({ atk: 10, mhp: 100, hp: 80, def: 5, cr: 0.1, aM: 1.5, burn: 1, bb: 3 });
    });
  });

  describe('applyStatFx', () => {
    it('ATK増加効果を適用する', () => {
      const snap = { atk: 10, mhp: 100, hp: 80, def: 5, cr: 0.1, aM: 1, burn: 0, bb: 0 };
      const result = applyStatFx(snap, { atk: 5 });
      expect(result.atk).toBe(15);
    });

    it('HP増加効果を適用する（HP/MHP両方増加）', () => {
      const snap = { atk: 10, mhp: 100, hp: 80, def: 5, cr: 0.1, aM: 1, burn: 0, bb: 0 };
      const result = applyStatFx(snap, { mhp: 20 });
      expect(result.mhp).toBe(120);
      expect(result.hp).toBe(100);
    });

    it('会心率は1を超えない', () => {
      const snap = { atk: 10, mhp: 100, hp: 80, def: 5, cr: 0.9, aM: 1, burn: 0, bb: 0 };
      const result = applyStatFx(snap, { cr: 0.5 });
      expect(result.cr).toBe(1);
    });
  });

  describe('deepCloneRun', () => {
    it('RunStateの深いコピーを作成し、元のオブジェクトと独立している', () => {
      const run = makeRun({ en: { n: 'test', hp: 10, mhp: 10, atk: 5, def: 0, bone: 1 } });
      const cloned = deepCloneRun(run);

      // 値が同一であること
      expect(cloned.hp).toBe(run.hp);
      expect(cloned.en?.n).toBe('test');

      // 参照が異なること
      expect(cloned).not.toBe(run);
      expect(cloned.al).not.toBe(run.al);
      expect(cloned.log).not.toBe(run.log);
      expect(cloned.en).not.toBe(run.en);
    });
  });
});

describe('clamp', () => {
  it('値を範囲内にクランプする', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
  });
});

describe('applyStatFx', () => {
  const base: StatSnapshot = { atk: 10, mhp: 80, hp: 80, def: 2, cr: 0.05, aM: 1, burn: 0, bb: 0 };

  it('ATK増加を適用する', () => {
    const s = applyStatFx(base, { atk: 5 });
    expect(s.atk).toBe(15);
  });

  it('DEF増加を適用する', () => {
    const s = applyStatFx(base, { def: 3 });
    expect(s.def).toBe(5);
  });

  it('会心率を上限1でクランプする', () => {
    const s = applyStatFx(base, { cr: 2 });
    expect(s.cr).toBe(1);
  });

  it('最大HPと現HPを同時に増加する', () => {
    const s = applyStatFx(base, { mhp: 20 });
    expect(s.mhp).toBe(100);
    expect(s.hp).toBe(100);
  });

  it('回復はmhpを超えない', () => {
    const dmg = { ...base, hp: 50 };
    const s = applyStatFx(dmg, { heal: 100 });
    expect(s.hp).toBe(80);
  });

  it('全回復を適用する', () => {
    const dmg = { ...base, hp: 10 };
    const s = applyStatFx(dmg, { full: 1 });
    expect(s.hp).toBe(80);
  });

  it('自傷ダメージを適用する（HP最低1）', () => {
    const low = { ...base, hp: 5 };
    const s = applyStatFx(low, { sd: 10 });
    expect(s.hp).toBe(1);
  });

  it('火傷フラグを設定する', () => {
    const s = applyStatFx(base, { burn: 1 });
    expect(s.burn).toBe(1);
  });

  it('HP半減を適用する', () => {
    const s = applyStatFx(base, { half: 1 });
    expect(s.mhp).toBe(40);
    expect(s.hp).toBe(40);
  });

  it('ATK倍率を乗算する', () => {
    const s = applyStatFx(base, { aM: 2 });
    expect(s.aM).toBe(2);
  });

  it('骨ボーナスを加算する', () => {
    const s = applyStatFx(base, { bb: 3 });
    expect(s.bb).toBe(3);
  });
});

describe('mkPopup', () => {
  it('通常ダメージは白色で標準サイズ', () => {
    const p = mkPopup(10, false, false);
    expect(p.v).toBe(10);
    expect(p.cl).toBe('#ffffff');
    expect(p.fs).toBe(15);
    expect(p.a).toBe(1);
  });

  it('会心ダメージは赤色で大サイズ', () => {
    const p = mkPopup(25, true, false);
    expect(p.cl).toBe('#ff3030');
    expect(p.fs).toBe(24);
  });

  it('回復は緑色', () => {
    const p = mkPopup(15, false, true);
    expect(p.cl).toBe('#50ff90');
    expect(p.fs).toBe(16);
  });
});
