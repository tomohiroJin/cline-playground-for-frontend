/**
 * IPNE エンディング分岐システム
 *
 * クリアタイムに基づく5段階評価（S/A/B/C/D）と
 * 各評価に応じたエピローグテキスト・色を提供する
 */

import { GAME_BALANCE } from '../config/game-balance';
import { Rating, RatingValue, EpilogueText } from '../types/game-state';

// 評価閾値（ミリ秒）— 5ステージ合計基準
export const RATING_THRESHOLDS = {
  S: 600000,   // 10分
  A: 900000,   // 15分
  B: 1500000,  // 25分
  C: 2400000,  // 40分
} as const;

// 評価色
export const RATING_COLORS = {
  s: '#fbbf24', // 金色
  a: '#94a3b8', // 銀色
  b: '#b45309', // 銅色
  c: '#3b82f6', // 青色
  d: '#6b7280', // 灰色
} as const;

// ゲームオーバーテキスト
const GAME_OVER_TEXT: EpilogueText = {
  title: '冒険の終わり',
  text: '迷宮の闇に飲み込まれた。だが、これで終わりではない。再び挑戦しよう。',
  paragraphs: [
    '意識が遠のいていく。構造体の壁が、ゆっくりと閉じていく。',
    '記録装置だけが、最後まで動作を続けていた。',
    '取得されたデータは、次の調査員へと引き継がれる。',
    'この犠牲は、無駄にはならない。',
  ],
};

/**
 * 評価に使う時間（ms）
 *
 * 調査に寄り道した分を引く。調べるほど評価が下がり、寄り道が損になるのを防ぐため。
 */
export const getRatedTime = (timeMs: number, surveyCount: number): number =>
  Math.max(0, timeMs - surveyCount * GAME_BALANCE.survey.ratingBonusMs);

/**
 * クリアタイムから評価を計算する
 * @param timeMs クリアタイム（ミリ秒）
 * @returns 評価ランク
 */
export function calculateRating(timeMs: number): RatingValue {
  if (timeMs <= RATING_THRESHOLDS.S) {
    return Rating.S;
  }
  if (timeMs <= RATING_THRESHOLDS.A) {
    return Rating.A;
  }
  if (timeMs <= RATING_THRESHOLDS.B) {
    return Rating.B;
  }
  if (timeMs <= RATING_THRESHOLDS.C) {
    return Rating.C;
  }
  return Rating.D;
}

/**
 * ゲームオーバー時のテキストを取得する
 * @returns ゲームオーバーテキスト（タイトルと本文）
 */
export function getGameOverText(): EpilogueText {
  return GAME_OVER_TEXT;
}

/**
 * 評価に応じた色コードを取得する
 * @param rating 評価ランク
 * @returns 色コード（16進数）
 */
export function getRatingColor(rating: RatingValue): string {
  return RATING_COLORS[rating];
}
