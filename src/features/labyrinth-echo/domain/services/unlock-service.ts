/**
 * 迷宮の残響 - UnlockService（アンロック計算サービス）
 *
 * アンロック効果の集約・プレイヤー生成を行う純粋関数群。
 * game-logic.ts から抽出。
 */
import { CFG } from '../constants/config';
import { UNLOCKS } from '../constants/unlock-defs';
import { FX_DEFAULTS, FX_MULT, FX_BOOL } from '../models/unlock';
import type { FxState, FxMultKey, FxBoolKey, FxAddKey } from '../models/unlock';
import type { Player } from '../models/player';
import { createPlayer } from '../models/player';
import type { DifficultyDef } from '../models/difficulty';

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
