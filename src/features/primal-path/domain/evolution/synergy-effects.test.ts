/**
 * 8タグ × Tier1/Tier2 の 16 効果が、実際の戦闘か状態の数値を変えることを確かめる。
 *
 * 文明ツリーも火傷も持たない「まっさらなラン」で測る。ツリーを買うまで効かない
 * シナジーや、別のカードを引くまで効かないシナジーが紛れ込むのを防ぐため。
 */
import type { RunState } from '../types/game-state';
import type { Evolution, SynergyTag } from '../types/evolution';
import type { Ally } from '../types/units';
import { makeRun } from '../../__tests__/test-helpers';
import { startBattle } from '../battle/battle-service';
import { tick } from '../battle/tick-phases';
import { applyAwkFx, awkInfo, checkAwakeningRules } from '../awakening/awakening-service';
import { AWK_SA } from '../constants/awakening';
import { EVOS } from '../constants/evolution';
import { applySynergyState } from './synergy-service';

/** 能力値を変えない、タグだけの進化 */
const tagged = (tag: SynergyTag, count: number): Evolution[] =>
  Array.from({ length: count }, () => ({ n: 'タグのみ', d: '', t: 'tech' as const, r: 0, e: {}, tags: [tag] }));

const fighter = (): Ally => ({ n: '狩人', hp: 20, mhp: 40, atk: 9, t: 'tech', a: 1 });

/** 会心は出るか出ないかの境目（0.14）、敵の追撃は出ない値を順に返す乱数 */
const battleRng = (critRoll: number) => {
  const rolls = [critRoll];
  return () => rolls.shift() ?? 0.99;
};

/** シナジーつきで戦闘を始めて 1 ターン進めた結果 */
function fight(tag: SynergyTag, count: number, over: Partial<RunState> = {}, critRoll = 0.99): RunState {
  const run = makeRun({
    hp: 200, mhp: 400, atk: 40, def: 2, cr: 0.05, cW: 0,
    al: [fighter()], evs: tagged(tag, count), ...over,
  });
  const started = startBattle(run, false);
  started.en = { n: '的', hp: 9999, mhp: 9999, atk: 30, def: 0, bone: 1 };
  return tick(started, false, battleRng(critRoll)).nextRun;
}

describe('シナジー 16 効果', () => {
  it('火 Tier1: 火傷を持たない部族でも、攻撃の 26% の火傷が入る', () => {
    expect(fight('fire', 1).dmgDealt).toBe(40 + 9);
    expect(fight('fire', 2).dmgDealt).toBe(40 + 9 + Math.floor(40 * 0.2 * 1.3));
  });

  it('火 Tier2: 火傷が2倍になり ATK+10', () => {
    expect(fight('fire', 3).dmgDealt).toBe(50 + 9 + Math.floor(50 * 0.2 * 2));
  });

  it('氷 Tier1/2: 被ダメージが DEF+5 / DEF+12 の分だけ減る', () => {
    expect(fight('ice', 1).dmgTaken).toBe(28);
    expect(fight('ice', 2).dmgTaken).toBe(23);
    expect(fight('ice', 3).dmgTaken).toBe(16);
  });

  it('氷 Tier2: 環境ダメージを受けない', () => {
    const hpLoss = (count: number) => {
      const r = fight('ice', count, { cBT: 'glacier' });
      return 200 - r.hp - r.dmgTaken;
    };
    expect(hpLoss(2)).toBe(3);
    expect(hpLoss(3)).toBe(0);
  });

  it('再生 Tier1/2: 再生の文明ツリーが無くても毎ターン回復する', () => {
    expect(fight('regen', 1).totalHealing).toBe(0);
    expect(fight('regen', 2).totalHealing).toBe(Math.floor(400 * 0.01 * 1.5));
    expect(fight('regen', 3).totalHealing).toBe(Math.floor(400 * 0.01 * 2));
  });

  it('再生 Tier2: 傷ついた仲間も毎ターン 3 回復し、最大HPは超えない', () => {
    expect(fight('regen', 2).al[0].hp).toBe(20);
    expect(fight('regen', 3).al[0].hp).toBe(23);
    expect(fight('regen', 3, { al: [{ ...fighter(), hp: 39 }] }).al[0].hp).toBe(40);
  });

  it('再生 Tier2: 倒れた仲間は回復しない', () => {
    expect(fight('regen', 3, { al: [{ ...fighter(), hp: 0, a: 0 }] }).al[0].hp).toBe(0);
  });

  it('再生: 回復禁止のチャレンジでは効かない', () => {
    const r = fight('regen', 3, { noHealing: true });
    expect(r.totalHealing).toBe(0);
    expect(r.al[0].hp).toBe(20);
  });

  it('盾 Tier1/2: 被ダメージが DEF+3 / DEF+8 の分だけ減る', () => {
    expect(fight('shield', 2).dmgTaken).toBe(25);
    expect(fight('shield', 3).dmgTaken).toBe(20);
  });

  it('盾 Tier2: 仲間の最大HP+5', () => {
    expect(fight('shield', 2).al[0].mhp).toBe(40);
    expect(fight('shield', 3).al[0]).toMatchObject({ hp: 25, mhp: 45 });
  });

  it('狩り Tier1/2: ATK+8 / ATK+15 と会心率+10', () => {
    expect(fight('hunt', 2).dmgDealt).toBe(48 + 9);
    expect(fight('hunt', 3).dmgDealt).toBe(55 + 9);
    // 会心率 5% では出ず、15% なら出る目
    expect(fight('hunt', 2, {}, 0.14).maxHit).toBe(48);
    expect(fight('hunt', 3, {}, 0.14).maxHit).toBe(77);
  });

  it('霊 Tier1/2: 覚醒ゲージ+1 で、1つ低い文明レベルから覚醒する', () => {
    const at = (count: number) => makeRun({ cT: 3, saReq: 4, evs: tagged('spirit', count) });
    expect(checkAwakeningRules(at(1))).toBeNull();
    expect(checkAwakeningRules(at(2))?.id).toBe('sa_tech');
    expect(checkAwakeningRules(at(3))?.id).toBe('sa_tech');
  });

  it('霊 Tier1: 「次の覚醒」の残りレベルの表示も 1 減る', () => {
    const need = (count: number) =>
      awkInfo(makeRun({ cT: 1, evs: tagged('spirit', count) })).find(a => a.nm === '技術・小')?.need;
    expect(need(1)).toBe('技術Lv4(残3)');
    expect(need(2)).toBe('技術Lv3(残2)');
  });

  it('霊 Tier2: 覚醒効果が 1.5 倍になる', () => {
    const awaken = (count: number) => applyAwkFx(
      makeRun({ atk: 10, evs: tagged('spirit', count) }), AWK_SA.tech.fx, 'sa_tech', '', '', null,
    ).atk;
    expect(awaken(2)).toBe(10 + 5);
    expect(awaken(3)).toBe(10 + 7);
  });

  it('部族 Tier1/2: 仲間の攻撃が +5 / +12', () => {
    expect(fight('tribe', 1).dmgDealt).toBe(40 + 9);
    expect(fight('tribe', 2).dmgDealt).toBe(40 + 14);
    expect(fight('tribe', 3).dmgDealt).toBe(40 + 21);
  });

  it('部族 Tier2: 仲間の最大HP+15', () => {
    expect(fight('tribe', 3).al[0]).toMatchObject({ hp: 35, mhp: 55 });
  });

  it('野生 Tier1/2: 会心率+5 / 会心率+12 と ATK+10', () => {
    expect(fight('wild', 1, {}, 0.09).maxHit).toBe(40);
    expect(fight('wild', 2, {}, 0.09).maxHit).toBe(56);
    expect(fight('wild', 2, {}, 0.14).maxHit).toBe(40);
    expect(fight('wild', 3, {}, 0.14).maxHit).toBe(70);
  });
});

describe('applySynergyState', () => {
  it('何度呼んでも、仲間の最大HPを重ねて足さない', () => {
    const once = applySynergyState(makeRun({ al: [fighter()], evs: tagged('tribe', 3) }));
    expect(applySynergyState(once)).toEqual(once);
  });

  it('別のシナジーが増えたら差分だけ足し、後から来た仲間には全部足す', () => {
    const tribe = applySynergyState(makeRun({ al: [fighter()], evs: tagged('tribe', 3) }));
    const both = applySynergyState({
      ...tribe, al: [...tribe.al, fighter()], evs: [...tribe.evs, ...tagged('shield', 3)],
    });
    expect(both.al.map(a => a.mhp)).toEqual([60, 60]);
  });

  it('倒れた仲間は最大HPだけ増え、起き上がらない', () => {
    const r = applySynergyState(makeRun({ al: [{ ...fighter(), a: 0, hp: 0 }], evs: tagged('tribe', 3) }));
    expect(r.al[0]).toMatchObject({ a: 0, hp: 0, mhp: 55 });
  });
});

describe('氷ビルド', () => {
  it('蘇生の要らない別々のカード3枚以上で氷 Tier2 に届き、3文明のどこからでも引ける', () => {
    const ice = EVOS.filter(e => e.tags?.includes('ice') && !e.e.revA);
    expect(new Set(ice.map(e => e.n)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(ice.map(e => e.t)).size).toBe(3);
    // レア抽選に頼らず組める
    expect(ice.filter(e => e.r === 0).length).toBeGreaterThanOrEqual(3);
  });
});
