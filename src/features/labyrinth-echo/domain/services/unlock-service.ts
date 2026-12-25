/**
 * 迷宮の残響 - UnlockService（アンロック計算サービス）
 *
 * アンロック効果の集約・プレイヤー生成を行う純粋関数群。
 */
import { CFG } from '../constants/config';
import { UNLOCKS } from '../constants/unlock-defs';
import { FX_DEFAULTS, FX_MULT, FX_BOOL } from '../models/unlock';
import type { FxState, FxMultKey, FxBoolKey, FxAddKey } from '../models/unlock';
import type { Player } from '../models/player';
import { createPlayer } from '../models/player';
import type { DifficultyDef, DifficultyId } from '../models/difficulty';
import type { UnlockDef } from '../models/unlock';
import type { MetaState } from '../models/meta-state';
import { DIFFICULTY } from '../constants/difficulty-defs';

/** 解放の関門が開いているか（指定の難易度か、それより難しい難易度をクリア済み） */
export const isGateOpen = (gate: DifficultyId | undefined, cleared: readonly DifficultyId[]): boolean => {
  if (!gate) return true;
  const rank = (id: DifficultyId) => DIFFICULTY.findIndex(d => d.id === id);
  return cleared.some(id => rank(id) >= rank(gate));
};

/** 知見ポイントで今すぐ購入できるか */
export const canPurchase = (def: UnlockDef, meta: MetaState): boolean =>
  def.cost > 0 && meta.kp >= def.cost && !meta.unlocked.includes(def.id) && isGateOpen(def.gateRequirement, meta.clearedDifficulties);

/** 条件を満たして自動で解放される、未所持のトロフィーと実績の ID */
export const earnedUnlocks = (meta: MetaState): string[] =>
  UNLOCKS.filter(u => !meta.unlocked.includes(u.id) && (
    (u.category === 'trophy' && !!u.difficultyRequirement
      && ((meta.clearedDifficulties as readonly string[]).includes(u.difficultyRequirement) || meta.endings.includes(u.difficultyRequirement)))
    || (u.category === 'achieve' && !!u.achievementCondition?.(meta))
  )).map(u => u.id);

/**
 * アンロック効果を集約する（純粋関数）
 * 指定されたアンロックIDリストの効果を合算して FxState を生成する。
 * 存在しないIDは無視される。
 * @post 返却値は FX_DEFAULTS と同じキーセットを持つ
 */
export const computeFx = (unlockIds: readonly string[]): FxState => {
  // Partial で段階的に構築し、最後に FxState へ合成する
  const mult: Record<FxMultKey, number> = {
    infoMult: FX_DEFAULTS.infoMult,
    healMult: FX_DEFAULTS.healMult,
    mnReduce: FX_DEFAULTS.mnReduce,
    hpReduce: FX_DEFAULTS.hpReduce,
  };
  const bool: Record<FxBoolKey, boolean> = {
    dangerSense: FX_DEFAULTS.dangerSense,
    bleedReduce: FX_DEFAULTS.bleedReduce,
    drainImmune: FX_DEFAULTS.drainImmune,
    curseImmune: FX_DEFAULTS.curseImmune,
    secondLife: FX_DEFAULTS.secondLife,
    chainBoost: FX_DEFAULTS.chainBoost,
    negotiator: FX_DEFAULTS.negotiator,
    mentalSense: FX_DEFAULTS.mentalSense,
  };
  const add: Record<FxAddKey, number> = {
    hpBonus: FX_DEFAULTS.hpBonus,
    mentalBonus: FX_DEFAULTS.mentalBonus,
    infoBonus: FX_DEFAULTS.infoBonus,
  };

  for (const uid of unlockIds) {
    const def = UNLOCKS.find(u => u.id === uid);
    if (!def?.effects) continue;
    for (const [k, v] of Object.entries(def.effects)) {
      if (FX_MULT.has(k as FxMultKey)) mult[k as FxMultKey] *= v as number;
      else if (FX_BOOL.has(k as FxBoolKey)) bool[k as FxBoolKey] = v as boolean;
      else add[k as FxAddKey] += v as number;
    }
  }

  return { ...add, ...mult, ...bool };
};

/**
 * プレイヤーの初期ステータスを生成する（Factory パターン）
 *
 * 難易度修正（abyss）・残響圧・継承レガシーの負値が積み上がると
 * BASE 値を下回り 0 以下になりうる（例: abyss + 残響圧6 + lg_elna → mn = -5）。
 * createPlayer の事後条件 maxHp/maxMn > 0 を満たすため、最小1にクランプする。
 * @post hp > 0 && mn > 0
 */
export const createNewPlayer = (diff: DifficultyDef, fx: FxState): Player => {
  const hp = Math.max(CFG.MIN_START_STAT, CFG.BASE_HP + fx.hpBonus + diff.modifiers.hpMod);
  const mn = Math.max(CFG.MIN_START_STAT, CFG.BASE_MN + fx.mentalBonus + diff.modifiers.mnMod);
  return createPlayer({ hp, maxHp: hp, mn, maxMn: mn, inf: CFG.BASE_INF + fx.infoBonus, statuses: [] });
};
