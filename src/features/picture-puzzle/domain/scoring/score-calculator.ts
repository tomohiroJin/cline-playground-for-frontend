/**
 * スコア計算ドメインサービス
 *
 * パズル完成時のスコアを計算する純粋関数。
 * 難易度ごとの目安に対する比で出来栄え（0〜10,000）を出し、ランクは出来栄えで、
 * 点数は出来栄え×難易度倍率で決める。倍率はランクに影響しない。
 */
import { assert } from '../../../../shared/utils/assert';
import { PuzzleScore, PuzzleRank } from '../types';
import { getDivisionMultiplier } from '../puzzle/value-objects/division';
import { getDivisionStandard } from './division-standard';

/** ランク閾値（倍率を掛ける前の出来栄えに当てる） */
export const RANK_THRESHOLDS = {
  THREE_STAR: 8000,
  TWO_STAR: 5000,
  ONE_STAR: 2000,
} as const;

/** スコア計算の定数 */
export const SCORE_CONSTANTS = {
  BASE_SCORE: 10_000,
  /** 出来栄えのうち手数が占める割合（残りは時間） */
  MOVE_WEIGHT: 0.6,
  /** ヒントを使ったときに残る割合 */
  HINT_RATIO: 0.9,
} as const;

/** スコア計算の入力 */
export interface ScoreInput {
  readonly actualMoves: number;
  readonly elapsedSeconds: number;
  readonly hintUsed: boolean;
  readonly division: number;
}

/**
 * ランクを判定する
 *
 * @param quality 倍率を掛ける前の出来栄え（0〜10,000）
 */
export const determineRank = (quality: number): PuzzleRank => {
  if (quality >= RANK_THRESHOLDS.THREE_STAR) return '★★★';
  if (quality >= RANK_THRESHOLDS.TWO_STAR) return '★★☆';
  if (quality >= RANK_THRESHOLDS.ONE_STAR) return '★☆☆';
  return 'クリア';
};

/** 目安に対する達成度。目安以内なら 1、目安の2倍かかると 0.5。いくら超えても 0 にはならない */
const achievement = (standard: number, actual: number): number =>
  standard / Math.max(standard, actual);

/**
 * スコアを計算する
 */
export const calculateScore = (input: ScoreInput): PuzzleScore => {
  assert(input.actualMoves >= 0, 'actualMoves must be non-negative');
  assert(input.elapsedSeconds >= 0, 'elapsedSeconds must be non-negative');

  const { BASE_SCORE, MOVE_WEIGHT, HINT_RATIO } = SCORE_CONSTANTS;
  const standard = getDivisionStandard(input.division);

  const quality =
    BASE_SCORE *
    (MOVE_WEIGHT * achievement(standard.moves, input.actualMoves) +
      (1 - MOVE_WEIGHT) * achievement(standard.seconds, input.elapsedSeconds)) *
    (input.hintUsed ? HINT_RATIO : 1);

  return {
    totalScore: Math.round(quality * getDivisionMultiplier(input.division)),
    moveCount: input.actualMoves,
    elapsedTime: input.elapsedSeconds,
    hintUsed: input.hintUsed,
    division: input.division,
    // 浮動小数点の誤差で、ちょうど閾値の出来栄えを落とさない
    rank: determineRank(Math.round(quality)),
    standardMoves: standard.moves,
    standardSeconds: standard.seconds,
  };
};
