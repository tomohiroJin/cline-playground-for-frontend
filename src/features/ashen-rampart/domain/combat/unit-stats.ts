/**
 * 守り手の実効ダメージと実効射程
 *
 * 地形（高台）と隣の守り手の支援を合わせた値を出す。戦闘と画面の表示が同じ関数を使う。
 */
import type { StageMap } from '../board/stage-map';
import { isHighGround } from '../board/stage-map';
import { getCardDefinition } from '../cards/card-pool';
import type { ActiveEnemy, CombatState } from './combat-state';

/** 高台に設置した守り手の火力倍率 */
export const HIGH_GROUND_DAMAGE_MULT = 1.3;

/**
 * 守り手の実効ダメージの内訳（標的によらない）
 *
 * 篝火の貢献を測るため、オーラ抜きのダメージと実効ダメージを両方返す。
 * 丸めはそれぞれに適用する（合計してから丸めると差分がずれる）。
 * 倍率の二重適用を避けるため、この関数だけがダメージ算出の責務を持つ。
 * 表示（board-plates.ts の実効値。反復7 段階2）も同じ関数を使い、画面と戦闘の数値をずらさない。
 */
export const towerDamageBreakdown = (
  state: CombatState,
  unitIndex: number,
  map: StageMap
): { total: number; auraBonus: number } => {
  const unit = state.units[unitIndex];
  if (!unit) return { total: 0, auraBonus: 0 };
  const spec = getCardDefinition(unit.cardId).tower;
  if (!spec || spec.aura) return { total: 0, auraBonus: 0 };
  const auraBonus = state.units.reduce((sum, other) => {
    const otherSpec = getCardDefinition(other.cardId).tower;
    const damageBonus = otherSpec?.aura?.towerDamageBonus;
    if (damageBonus === undefined) return sum;
    const adjacent =
      Math.abs(other.pos.x - unit.pos.x) <= 1 && Math.abs(other.pos.y - unit.pos.y) <= 1;
    return adjacent ? sum + damageBonus : sum;
  }, 0);
  const highGround = isHighGround(map, unit.pos) ? HIGH_GROUND_DAMAGE_MULT : 1;
  const base = Math.round(spec.damage * highGround);
  const total = Math.round(spec.damage * highGround * (1 + auraBonus));
  return { total, auraBonus: total - base };
};

/** 守り手の実効ダメージの内訳（射撃の呼び出し側の互換のため標的を受け取る。標的は使わない） */
export const damageBreakdown = (
  state: CombatState,
  unitIndex: number,
  map: StageMap,
  _target: ActiveEnemy
): { total: number; auraBonus: number } => towerDamageBreakdown(state, unitIndex, map);

/**
 * 守り手の実効ダメージ
 *
 * 倍率の二重適用を避けるため、towerDamageBreakdown がダメージ算出の責務を持ち、
 * 戦闘（damageBreakdown）と表示（board-plates）は同じ関数を通る。
 */
export const effectiveDamage = (
  state: CombatState,
  unitIndex: number,
  map: StageMap,
  target: ActiveEnemy
): number => damageBreakdown(state, unitIndex, map, target).total;

/**
 * 守り手の実効射程
 *
 * 基礎射程 + Σ隣接オーラの射程加算。effectiveDamage と同じく、
 * 算出責務をこの関数だけに持たせて加算の二重適用を防ぐ。
 * オーラの守り手自身は攻撃しないため 0 を返す。
 */
export const effectiveRange = (
  state: CombatState,
  unitIndex: number,
  _map: StageMap
): number => {
  const unit = state.units[unitIndex];
  if (!unit) return 0;
  const spec = getCardDefinition(unit.cardId).tower;
  if (!spec || spec.aura) return 0;
  const bonus = state.units.reduce((sum, other) => {
    const otherSpec = getCardDefinition(other.cardId).tower;
    const rangeBonus = otherSpec?.aura?.towerRangeBonus;
    if (rangeBonus === undefined) return sum;
    const adjacent =
      Math.abs(other.pos.x - unit.pos.x) <= 1 && Math.abs(other.pos.y - unit.pos.y) <= 1;
    return adjacent ? sum + rangeBonus : sum;
  }, 0);
  return spec.range + bonus;
};
