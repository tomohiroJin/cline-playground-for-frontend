import { CONFIG } from '../config';
import { RANKS } from '../constants';
import { RankConfig, ScoreCalc } from '../types';
import { speedDomain } from './speed-service';

/** スコア計算ドメインサービス */
export const scoringDomain = {
  /** スコアに応じたランクデータを取得する */
  getRankData: (score: number): RankConfig =>
    RANKS.find(rank => score >= rank.minScore) || RANKS[RANKS.length - 1],
  /** ランプクリア時のスコアを計算する */
  calcRampScore: (speed: number, combo: number): ScoreCalc => {
    const base = CONFIG.score.rampBase * speedDomain.getMultiplier(speed);
    return { base, bonus: combo > 1 ? Math.floor(base * (combo - 1) * 0.5) : 0 };
  },
  /** タイムボーナスを計算する */
  calcTimeBonus: (elapsed: number, max = 300): number => Math.max(0, Math.floor((max - elapsed) * 10)),
  /** 最終スコアを計算する */
  calcFinal: (score: number, speedBonus: number, timeBonus = 0): number =>
    score + speedBonus + timeBonus,
} as const;
