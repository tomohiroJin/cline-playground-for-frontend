/**
 * 覚醒サービス
 *
 * 覚醒ルールのチェック、覚醒効果の適用、覚醒情報の取得を担当する。
 */
import type { RunState } from '../types/game-state';
import type { EvoEffect } from '../types/evolution';
import type { CivLevels, CivTypeExt } from '../types/common';
import type { AwakeningRule, AwakeningNext } from '../types/awakening';
import { CIV_TYPES, TN, TC } from '../constants/civilization';
import { civLvs, civMin } from '../shared/civ-utils';
import { synergyBonusOf } from '../evolution/synergy-service';
import { applyStatFx, getSnap, writeSnapToRun, deepCloneRun } from '../shared/utils';

/** 覚醒の判定に使う文明レベル（霊シナジーの覚醒ゲージを足したもの） */
function gaugeOf(r: RunState): { lvs: CivLevels; mn: number; gauge: number } {
  const gauge = synergyBonusOf(r.evs).awkGauge;
  const { tech, life, rit } = civLvs(r);
  return { lvs: { tech: tech + gauge, life: life + gauge, rit: rit + gauge }, mn: civMin(r) + gauge, gauge };
}

/** 覚醒効果の倍率（霊の祖の +25% と、霊シナジー Tier2 の 1.5 倍を掛け合わせる） */
export function awkEffectMul(r: RunState): number {
  return (1 + (r.awkMul ?? 0)) * synergyBonusOf(r.evs).awkEffectMul;
}

/** 次に解除可能な覚醒ルールを返す（小→大の順、Tier2 は 1 回のみ） */
export function checkAwakeningRules(r: RunState): AwakeningRule | null {
  const done = r.awoken.map(a => a.id);
  const { lvs, mn } = gaugeOf(r);

  // Tier2 覚醒済みかチェック（fe が設定されていれば Tier2 は完了）
  const hasTier2 = r.fe !== null && r.fe !== undefined;

  const rules: AwakeningRule[] = [
    { id: 'sa_bal', t: 'bal', tier: 1, ok: mn >= 3 },
  ];
  CIV_TYPES.forEach(t => {
    rules.push({ id: 'sa_' + t, t, tier: 1, ok: lvs[t] >= r.saReq });
  });
  // Tier2 は hasTier2 でなければ候補に入れる
  if (!hasTier2) {
    rules.push({ id: 'fa_bal', t: 'bal', tier: 2, ok: mn >= 4 && done.indexOf('sa_bal') >= 0 });
    CIV_TYPES.forEach(t => {
      rules.push({ id: 'fa_' + t, t, tier: 2, ok: lvs[t] >= r.fReq });
    });
  }

  return rules.find(r2 => r2.ok && done.indexOf(r2.id) < 0) || null;
}

/** 覚醒効果の数値フィールドに倍率を掛ける */
function scaleAwkEffect(fx: EvoEffect, mul: number): EvoEffect {
  const numericKeys = ['atk', 'def', 'mhp', 'sd', 'burn', 'bb'] as const;
  const scaled: Record<string, unknown> = { ...(fx as Record<string, unknown>) };
  for (const k of numericKeys) {
    const v = (fx as Record<string, unknown>)[k];
    if (typeof v === 'number') scaled[k] = Math.floor(v * mul);
  }
  return scaled as EvoEffect;
}

/** 覚醒効果を適用する */
export function applyAwkFx(r: RunState, fx: EvoEffect, id: string, nm: string, cl: string, fe: CivTypeExt | null): RunState {
  const next = deepCloneRun(r);
  const mul = awkEffectMul(r);
  const scaledFx: EvoEffect = mul === 1 ? fx : scaleAwkEffect(fx, mul);
  writeSnapToRun(next, applyStatFx(getSnap(next), scaledFx));
  if ((fx as Record<string, unknown>).allyAtkMul) {
    next.al.forEach(a => { if (a.a) a.atk *= (fx as Record<string, number>).allyAtkMul; });
  }
  if ((fx as Record<string, unknown>).allyFullHeal) {
    next.al.forEach(a => { if (a.a) a.hp = a.mhp; });
  }
  // 小覚醒（fe=null）では、すでに得た大覚醒を消さない
  if (fe) next.fe = fe;
  next.awoken.push({ id, nm, cl });
  return next;
}

/** 次の覚醒候補リスト（最大3個） */
export function awkInfo(r: RunState): AwakeningNext[] {
  const done = r.awoken.map(a => a.id);
  const { lvs, mn, gauge } = gaugeOf(r);
  const nxt: AwakeningNext[] = [];

  if (mn < 3 && done.indexOf('sa_bal') < 0) {
    nxt.push({ nm: '調和・小', need: '全Lv' + (3 - gauge) + '(残' + Math.max(0, 3 - mn) + ')', cl: '#e0c060' });
  }
  CIV_TYPES.forEach(t => {
    const sid = 'sa_' + t;
    if (lvs[t] < r.saReq && done.indexOf(sid) < 0) {
      nxt.push({ nm: TN[t] + '・小', need: TN[t] + 'Lv' + (r.saReq - gauge) + '(残' + Math.max(0, r.saReq - lvs[t]) + ')', cl: TC[t] });
    }
  });
  if (mn >= 3 && done.indexOf('sa_bal') >= 0 && mn < 4 && done.indexOf('fa_bal') < 0) {
    nxt.push({ nm: '調和・大', need: '全Lv' + (4 - gauge) + '(残' + Math.max(0, 4 - mn) + ')', cl: '#e0c060' });
  }
  CIV_TYPES.forEach(t => {
    const fid = 'fa_' + t;
    if (lvs[t] < r.fReq && done.indexOf(fid) < 0) {
      nxt.push({ nm: TN[t] + '・大', need: TN[t] + 'Lv' + (r.fReq - gauge) + '(残' + Math.max(0, r.fReq - lvs[t]) + ')', cl: TC[t] });
    }
  });

  return nxt.slice(0, 3);
}
