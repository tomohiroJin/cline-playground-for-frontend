import type { GameState, ModDef } from './types';
import type { RngApi } from './rng';
import { MODS } from './game-config';
import { SeededRand, dateToSeed } from './seeded-random';

/** ST2 以降でモディファイアが付く確率 */
const MODIFIER_CHANCE = 0.6;

/**
 * デイリー用の乱数を、日付と用途から作る
 *
 * 1本の乱数列を使い回すと、選んだパークや装備で消費数が変わり、その後の条件が人によってずれる。
 * 用途ごとに独立した列にして、同じ日なら誰でも同じ結果になるようにする。
 */
function createDailyRng(dailyId: string, purpose: string): RngApi {
  return new SeededRand(dateToSeed(`${dailyId}#${purpose}`));
}

/** デイリーなら日付と用途で決まる乱数を、それ以外は渡された乱数をそのまま返す */
export function rngFor(g: Pick<GameState, 'dailyId'>, fallback: RngApi, purpose: string): RngApi {
  return g.dailyId ? createDailyRng(g.dailyId, purpose) : fallback;
}

/** ステージ（0-indexed）のモディファイアを抽選する。ST1 には付かない */
export function rollStageModifier(stage: number, rng: RngApi): ModDef | null {
  return stage >= 1 && rng.chance(MODIFIER_CHANCE) ? rng.pick(MODS) : null;
}

/**
 * デイリーで全員が使うスタイル。UNLOCK の効果も付けない
 *
 * 装備と購入品を持ち込めると、同じ日でもシールドの枚数や予告の長さが人によって変わるため。
 */
export const DAILY_LOADOUT: readonly string[] = ['standard'];

/** デイリーの最後のステージ（0-indexed）。裏ステージは解禁していても含めない */
export const DAILY_LAST_STAGE = 4;

/** 抽選に使う乱数の用途名 */
export const modifierPurpose = (stage: number): string => `mod:${stage}`;

/** その日のデイリーで、ステージ（0-indexed）に付くモディファイア */
export function getDailyStageModifier(dailyId: string, stage: number): ModDef | null {
  return rollStageModifier(stage, createDailyRng(dailyId, modifierPurpose(stage)));
}
