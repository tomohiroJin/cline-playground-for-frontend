// ============================================================================
// Deep Sea Interceptor - ステージの進行
// ============================================================================

import { BOSS_DEFEAT_DELAY_MS, DIFFICULTY_CONFIG, STAGE_CONFIG } from './constants';
import type { Difficulty, GameState } from './types';

/** 今のステージに入った時刻。ステージ1と、途中のステージから直接始めたときはゲームの開始時刻 */
export const getStageStartTime = ({ gameStartTime, stageClearTime }: Pick<GameState, 'gameStartTime' | 'stageClearTime'>): number =>
  Math.max(gameStartTime, stageClearTime);

/**
 * ボスが出るまでに必要な、ステージ内の得点
 *
 * 得点の倍率を打ち消したうえで敵の出る速さを掛けるので、倒す数は易しいほど少なく、
 * かかる時間は難易度によらず同じくらいになる。
 */
export function requiredStageScore(stage: number, difficulty: Difficulty): number {
  const { scoreMultiplier, spawnRateMultiplier } = DIFFICULTY_CONFIG[difficulty];
  return STAGE_CONFIG[stage].bossScore * scoreMultiplier * spawnRateMultiplier;
}

/** ステージ進行結果 */
export interface StageProgressionResult {
  event: 'none' | 'stageCleared' | 'ending';
  nextStage: number;
  bonus: number;
}

/** ステージ進行判定（純粋関数） */
export function checkStageProgression(
  bossDefeated: boolean,
  bossDefeatedTime: number,
  stage: number,
  score: number,
  maxCombo: number,
  grazeCount: number,
  now: number,
): StageProgressionResult {
  if (!bossDefeated || now - bossDefeatedTime <= BOSS_DEFEAT_DELAY_MS) {
    return { event: 'none', nextStage: stage, bonus: 0 };
  }

  if (stage < 5) {
    const bonus = 1000 * stage + maxCombo * 10 + grazeCount * 5;
    return { event: 'stageCleared', nextStage: stage + 1, bonus };
  }

  return { event: 'ending', nextStage: stage, bonus: 0 };
}
