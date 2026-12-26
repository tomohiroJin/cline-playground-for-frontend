/**
 * 「方針のあるプレイヤー」の選び方。
 *
 * 画面に出ている情報（自分の能力・仲間・シナジー・次のボスの数値）だけを使い、
 * 「このバイオームのボスを倒しきるまで、あと何倍の余裕があるか」が最も伸びる手を選ぶ。
 * 乱数の先読みはしない。
 */
import type { RunState } from '../domain/types/game-state';
import type { Evolution } from '../domain/types/evolution';
import type { KeystoneDef } from '../domain/types/keystone';
import type { BiomeId } from '../domain/types/common';
import { BOSS, BOSS_ARMOR_RATIO, BOSS_HIT_CAP } from '../domain/constants/battle';
import { finalBossHpMul } from '../domain/battle/boss-service';
import { omenStatus } from '../domain/battle/omen-service';
import { applyEvo } from '../domain/evolution/evolution-service';
import { applySynergyState, synergyBonusOf } from '../domain/evolution/synergy-service';
import { applyBiomeSelection } from '../domain/progression/biome-service';
import { applyKeystone, keystonePlayerAtkMods } from '../domain/keystone/keystone-service';
import { aliveAllies, biomeBonus, calcEnvDmg } from '../domain/battle/combat-calculator';
import { civLvs } from '../domain/shared/civ-utils';

/** あと1枚でシナジーが育つタグへの期待（ほぼ同点のときに効く程度の重み） */
const SYNERGY_HOPE = 0.03;
/** 予兆の備えが足りないあいだ、そのタグの進化に上乗せする評価 */
const OMEN_HOPE = 0.35;

/** 踏破が進むほど、目の前のバイオームのボスではなく最終ボスを見据える */
function targetOf(r: RunState): { hp: number; atk: number; def: number } {
  const final = r.bc >= 2 || r.cBT === 'final';
  const boss = final ? BOSS.fl : BOSS[r.cBT as BiomeId];
  return { hp: boss.hp * (final ? finalBossHpMul(r.dd) : r.dd.hm), atk: boss.atk * r.dd.am, def: boss.def };
}

/** ボスを倒しきる余裕（耐えられるターン数 ÷ 倒すのに要るターン数）の対数 */
export function buildScore(run: RunState): number {
  const r = applySynergyState(run);
  const sb = synergyBonusOf(r.evs);
  const target = targetOf(r);
  const mods = keystonePlayerAtkMods(r);
  const crit = 1 + Math.min(1, r.cr + sb.crBonus / 100) * 0.4;
  const attack = (r.atk + sb.atkBonus + mods.flatAdd) * mods.mult * r.aM * r.dm * crit * biomeBonus(r.cBT, civLvs(r));
  const burn = r.burn ? attack * 0.2 * sb.burnMul * (r.burnDmgMul ?? 1) : 0;
  const allies = aliveAllies(r.al);
  const allyDmg = allies.filter(a => !a.h)
    .reduce((sum, a) => sum + Math.max(1, a.atk + sb.allyAtkBonus - target.def), 0);
  const perTurn = Math.min(Math.max(1, attack - target.def) + burn + allyDmg, target.hp * BOSS_HIT_CAP);
  const turnsToKill = target.hp * (1 + BOSS_ARMOR_RATIO) / perTurn;

  const guard = allies.some(a => a.tk) ? 0.6 : 1;
  const hit = Math.max(1, target.atk - r.def - sb.defBonus) * guard;
  const env = calcEnvDmg(r.cBT, r.dd.env, r.tb, r.fe, sb.envImmune);
  const heal = r.mhp * (r.tb.rg + sb.regenRate) * (1 + sb.healBonusRatio)
    + allies.filter(a => a.h).reduce((sum, a) => sum + a.atk * 2.5, 0);
  const turnsAlive = Math.max(1, r.hp) / Math.max(1, hit + env - heal);
  return Math.log(turnsAlive / turnsToKill);
}

/** 進化候補から、余裕が最も伸びる1枚を選ぶ */
export function planEvo(run: RunState, picks: readonly Evolution[]): Evolution {
  const omen = omenStatus(run);
  const tags = run.evs.flatMap(e => e.tags ?? []);
  const score = (ev: Evolution): number => {
    // 仲間は誰が来るか分からないので、乱数は真ん中の値に固定して見積もる
    const { nextRun } = applyEvo(run, ev, () => 0.5);
    const hope = (ev.tags ?? []).reduce((sum, tag) => sum + Math.min(2, tags.filter(t => t === tag).length + 1), 0);
    const omenHope = omen && omen.short > 0 && ev.tags?.includes(omen.tag) ? OMEN_HOPE : 0;
    return buildScore(nextRun) + hope * SYNERGY_HOPE + omenHope;
  };
  return picks.reduce((best, ev) => (score(ev) > score(best) ? ev : best));
}

/** キーストーンは、数字に出るものは見積もりで、出ないものは固定の期待値で比べる */
const KEYSTONE_HOPE: Readonly<Partial<Record<KeystoneDef['id'], number>>> = {
  hunter_stack: 0.5, undying_prayer: 0.3, eternal_freeze: 0.3, thorn_guard: 0.15, chain_blaze: 0.1, bone_eater: 0.1, madblood: 0.1,
};
export function planKeystone(run: RunState, picks: readonly KeystoneDef[]): KeystoneDef {
  const score = (k: KeystoneDef): number => buildScore(applyKeystone(run, k.id)) + (KEYSTONE_HOPE[k.id] ?? 0);
  return picks.reduce((best, k) => (score(k) > score(best) ? k : best));
}

/** 相性と環境ダメージを見て、いま最も余裕のあるバイオームを選ぶ */
export function planBiome(run: RunState, options: readonly BiomeId[]): BiomeId {
  const score = (b: BiomeId): number => buildScore(applyBiomeSelection({ ...run, bc: 0 }, b));
  return options.reduce((best, b) => (score(b) > score(best) ? b : best));
}
