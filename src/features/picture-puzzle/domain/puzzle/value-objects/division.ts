/**
 * Division 値オブジェクト
 *
 * パズルの分割数を表す値オブジェクト。
 * 有効な分割数のみ許可する。
 */
import { assert } from '../../../../../shared/utils/assert';
import { VALID_DIVISIONS, SHUFFLE_FACTOR } from '../../constants';

/** 分割数の型 */
export type Division = (typeof VALID_DIVISIONS)[number];

/**
 * 難易度別の乗数テーブル
 *
 * VALID_DIVISIONS の全値に対応する乗数を定義する。
 * 新しい分割数を追加する場合はここにも乗数を追加すること。
 */
const DIVISION_MULTIPLIERS: Record<Division, number> = {
  2: 0.3,
  3: 0.5,
  4: 1.0,
  5: 1.5,
  6: 2.0,
  8: 3.5,
  10: 5.0,
  16: 10.0,
  32: 20.0,
};

/**
 * バリデーション付き Division ファクトリ
 */
export const createDivision = (value: number): Division => {
  assert(
    (VALID_DIVISIONS as readonly number[]).includes(value),
    `Invalid division: ${value}. Must be one of ${VALID_DIVISIONS.join(', ')}`
  );
  return value as Division;
};

/**
 * 分割数から、シャッフルで最低限動かす回数を計算する
 */
export const calculateShuffleMoves = (division: number): number =>
  division * division * SHUFFLE_FACTOR;

/**
 * 開始時点で正しい位置に残ってよいピースの割合の上限
 *
 * 2×2 は3枚しかないので1枚も残さない。大きい盤面は、手数が増えすぎないよう少し緩める。
 */
const MAX_INITIAL_CORRECT_RATIOS: Record<Division, number> = {
  2: 0,
  3: 0.15,
  4: 0.15,
  5: 0.15,
  6: 0.15,
  8: 0.15,
  10: 0.15,
  16: 0.2,
  32: 0.25,
};

/** 分割数から、開始時点の正位置率の上限（0〜1）を取得する */
export const getMaxInitialCorrectRatio = (division: Division): number =>
  MAX_INITIAL_CORRECT_RATIOS[division];

/**
 * 分割数から難易度倍率を取得する
 */
export const getDivisionMultiplier = (division: number): number =>
  (DIVISION_MULTIPLIERS as Record<number, number>)[division] ?? 1.0;
