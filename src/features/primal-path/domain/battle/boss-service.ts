/**
 * ボスサービス
 *
 * 最終ボスの選出・開始・撃破処理を担当する。
 */
import type { RunState } from '../types/game-state';
import type { Difficulty } from '../types/common';
import type { Enemy } from '../types/units';
import {
  BOSS,
  FINAL_BOSS_ORDER,
  BOSS_CHAIN_SCALE,
  BOSS_ARMOR_RATIO,
  BOSS_CLEAR_HEAL_RATIO,
} from '../constants/battle';
import { scaleEnemy } from './combat-calculator';
import { deepCloneRun } from '../shared/utils';

/** 最高文明からボスキーを決定する（覚醒優先） */
export function resolveFinalBossKey(r: RunState): string {
  const map: Record<string, string> = { tech: 'ft', life: 'fl', rit: 'fr', bal: 'fb' };
  if (r.fe && map[r.fe]) return map[r.fe];
  return r.cT >= r.cL && r.cT >= r.cR ? 'ft' : r.cL >= r.cR ? 'fl' : 'fr';
}

/** ボスの装甲の最大量 */
export function bossArmorMax(e: Pick<Enemy, 'mhp'>): number {
  return Math.floor(e.mhp * BOSS_ARMOR_RATIO);
}

/** 最終ボスの体力倍率 */
export function finalBossHpMul(dd: Difficulty): number {
  return dd.hm * (dd.fhm ?? 1);
}

/** 最終ボス戦を開始する */
export function startFinalBoss(r: RunState): { nextRun: RunState; bossKey: string } {
  const bk = resolveFinalBossKey(r);
  const next = deepCloneRun(r);
  next._fbk = bk;
  next._fPhase = 1;
  next.cBT = 'final';
  next.en = scaleEnemy(BOSS[bk], finalBossHpMul(next.dd), next.dd.am, 1);
  next.en.boss = true; // 最終ボスも一撃不可（被ダメージ上限）
  next.en.armor = bossArmorMax(next.en); // 装甲を付与
  next.cW = next.wpb + 1;
  next.log = [];
  next.wTurn = 0;
  next._wDmgBase = next.dmgDealt;
  return { nextRun: next, bossKey: bk };
}

/** ボス撃破時処理（連戦/勝利判定） */
export function handleFinalBossKill(r: RunState): { nextRun: RunState; gameWon: boolean } {
  const next = deepCloneRun(r);
  if (next._fPhase < next.dd.bb) {
    next._fPhase++;
    // アトリション: 連戦間の回復を抑制。連戦が消耗ガントレットになる
    const rec = Math.floor(next.mhp * BOSS_CLEAR_HEAL_RATIO);
    next.hp = Math.min(next.hp + rec, next.mhp);
    // FINAL_BOSS_ORDER から次のボスを選出
    const order = FINAL_BOSS_ORDER[next._fbk];
    const nextBossKey = order
      ? order[Math.min(next._fPhase - 1, order.length - 1)]
      : next._fbk;
    // BOSS_CHAIN_SCALE でスケーリング
    const chainScale = BOSS_CHAIN_SCALE[Math.min(next._fPhase - 1, BOSS_CHAIN_SCALE.length - 1)];
    next.en = scaleEnemy(BOSS[nextBossKey], finalBossHpMul(next.dd), next.dd.am, chainScale);
    next.en.boss = true; // 連戦ボスも一撃不可（被ダメージ上限）
    next.en.armor = bossArmorMax(next.en); // 装甲を付与
    // 戦闘状態リセット
    next.log = [];
    next.wTurn = 0;
    next._wDmgBase = next.dmgDealt;
    return { nextRun: next, gameWon: false };
  }
  return { nextRun: next, gameWon: true };
}
