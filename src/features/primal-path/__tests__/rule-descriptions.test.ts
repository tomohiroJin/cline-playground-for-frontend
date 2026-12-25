/**
 * 遊び方・選択画面に出すトーテムとキーストーンの説明文が、実装の数値と一致することを確かめる
 */
import type { KeystoneId } from '../domain/types/keystone';
import { TOTEMS } from '../domain/constants/totem';
import { KEYSTONES } from '../domain/constants/keystone';
import {
  applyKeystone, isKeystoneFreezeTurn, keystoneLethalGuard, keystonePlayerAtkMods, keystoneReflectDmg, onKeystoneKill,
} from '../domain/keystone/keystone-service';
import { makeRun } from './test-helpers';

const pct = (v: number) => `${Math.round(Math.abs(v) * 100)}%`;
const sign = (v: number) => (v < 0 ? '-' : '+');

describe('トーテムの説明', () => {
  it.each(TOTEMS.map(t => [t.nm, t] as const))('%s: 効果の数値がすべて説明に出ている', (_nm, { desc, effect: e }) => {
    if (e.mhpMul) expect(desc).toContain(`最大HP${sign(e.mhpMul - 1)}${pct(e.mhpMul - 1)}`);
    if (e.atkMul) expect(desc).toContain(`ATK${sign(e.atkMul - 1)}${pct(e.atkMul - 1)}`);
    if (e.crAdd) expect(desc).toContain(`会心+${pct(e.crAdd)}`);
    if (e.burnDmgMul) expect(desc).toContain(`火傷ダメージ+${pct(e.burnDmgMul - 1)}`);
    if (e.mxaAdd) expect(desc).toContain(`仲間枠+${e.mxaAdd}`);
    if (e.startAlly) expect(desc).toContain('開始仲間1体');
    if (e.allyAtkBonus) expect(desc).toContain(`仲間ATK+${pct(e.allyAtkBonus)}`);
    if (e.defAdd) expect(desc).toContain(`DEF+${e.defAdd}`);
    if (e.envDmgR) expect(desc).toContain(`環境ダメージ-${pct(e.envDmgR)}`);
    if (e.awkReqReduce) expect(desc).toContain(`覚醒要求-${e.awkReqReduce}`);
    if (e.awkMul) expect(desc).toContain(`覚醒効果+${pct(e.awkMul)}`);
    if (e.biomeScale) expect(desc).toContain(`全ステ+${pct(e.biomeScale)}`);
  });
});

describe('キーストーンの説明', () => {
  const run = (id: KeystoneId, over = {}) => makeRun({ keystones: [id], hp: 100, mhp: 100, ...over });
  const mods = (id: KeystoneId, over = {}) => keystonePlayerAtkMods(run(id, over));

  /** 説明文と、その数値を実装から確かめる手順。10種すべてを書く */
  const checks: Record<KeystoneId, [desc: string, check: () => void]> = {
    madblood: ['HP30%以下の間 ATK×1.6', () => {
      expect(mods('madblood', { hp: 29 }).mult).toBe(1.6);
      expect(mods('madblood', { hp: 31 }).mult).toBe(1);
    }],
    primal_roar: ['序盤ATK+50%、ウェーブ毎に減衰', () => {
      expect(mods('primal_roar', { cW: 1 }).mult).toBe(1.5);
      expect(mods('primal_roar', { cW: 2 }).mult).toBe(1.4);
    }],
    hunter_stack: ['キルごとにATK+3（ラン中恒久）', () => {
      const r = run('hunter_stack');
      onKeystoneKill(r);
      expect(keystonePlayerAtkMods(r).flatAdd).toBe(3);
    }],
    wolf_pack: ['生存仲間1体ごとにATK+10%', () => {
      const al = [{ n: '', hp: 1, mhp: 1, atk: 1, t: 'tech', a: 1 }];
      expect(mods('wolf_pack', { al }).mult).toBeCloseTo(1.1);
    }],
    bone_eater: ['獲得骨10ごとにATK+1', () => {
      expect(mods('bone_eater', { bE: 20 }).flatAdd).toBe(2);
    }],
    chain_blaze: ['火傷中にキルで火傷倍率+0.2（恒久）', () => {
      const r = run('chain_blaze', { burn: 1 });
      onKeystoneKill(r);
      expect(r.ksStacks?.chain_blaze).toBeCloseTo(0.2);
    }],
    thorn_guard: ['被ダメージの30%を反射', () => {
      expect(keystoneReflectDmg(run('thorn_guard'), 100)).toBe(30);
    }],
    eternal_freeze: ['4ターンごとに敵の攻撃を無効化', () => {
      expect([1, 2, 3, 4, 5, 8].filter(wTurn => isKeystoneFreezeTurn(run('eternal_freeze', { wTurn })))).toEqual([4, 8]);
    }],
    undying_prayer: ['戦闘ごと1回、致死をHP1で耐える', () => {
      const r = run('undying_prayer', { hp: 0 });
      expect([keystoneLethalGuard(r), r.hp, keystoneLethalGuard(r)]).toEqual([true, 1, false]);
    }],
    double_edge: ['DEFを0にし、失ったDEF×3をATKへ', () => {
      expect(applyKeystone(makeRun({ atk: 10, def: 4 }), 'double_edge')).toMatchObject({ atk: 22, def: 0 });
    }],
  };

  it.each(KEYSTONES.map(k => [k.nm, k] as const))('%s', (_nm, k) => {
    const [desc, check] = checks[k.id];
    expect(k.desc).toBe(desc);
    check();
  });
});
