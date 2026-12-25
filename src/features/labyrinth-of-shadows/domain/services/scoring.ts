/**
 * スコア計算サービス
 * 鍵取得・勝利・コンボに関するスコア計算の純粋関数群
 */
import type { PlayStats, ScoreBreakdown } from '../types';
import { GAME_BALANCE } from '../constants';

const {
  KEY_BASE_SCORE,
  VICTORY_BONUS,
  COMBO_TIME_WINDOW,
  LIFE_BONUS,
  NO_DAMAGE_BONUS,
  STEALTH_BONUS,
  STEALTH_LOSS_PER_SPOTTED,
} = GAME_BALANCE.scoring;

/** 鍵取得時のスコアを計算する */
export const calculateKeyScore = (combo: number): number => {
  return KEY_BASE_SCORE * combo;
};

/** 脱出時の結果 */
export interface VictoryResult {
  /** 探索中に得た点 */
  readonly exploreScore: number;
  readonly remainingTime: number;
  readonly lives: number;
  readonly stats: Pick<PlayStats, 'spotted' | 'hits'>;
  readonly multiplier: number;
}

/** 脱出時のスコアを、内訳つきで計算する */
export const calculateScoreBreakdown = (r: VictoryResult): ScoreBreakdown => {
  const parts = {
    explore: r.exploreScore,
    clear: VICTORY_BONUS,
    time: Math.floor(r.remainingTime / 100),
    lives: r.lives * LIFE_BONUS,
    noDamage: r.stats.hits === 0 ? NO_DAMAGE_BONUS : 0,
    stealth: Math.max(0, STEALTH_BONUS - r.stats.spotted * STEALTH_LOSS_PER_SPOTTED),
  };
  const sum = Object.values(parts).reduce((a, b) => a + b, 0);
  return { ...parts, multiplier: r.multiplier, total: Math.round(sum * r.multiplier) };
};

/** コンボ数を計算する（時間窓内の連続取得を判定） */
export const calculateCombo = (
  currentCombo: number,
  gameTime: number,
  lastKeyTime: number
): number => {
  if (gameTime - lastKeyTime < COMBO_TIME_WINDOW) {
    return currentCombo + 1;
  }
  return 1;
};
