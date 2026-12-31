/**
 * 回答処理の純粋関数群
 *
 * 旧 answer-processor.ts から移動。
 */
import { AnswerResult, Difficulty, GameStats } from '../types';
import { CONFIG, DEBT_EVENTS, getDebtPoints } from '../constants';
import { getDifficultyConfig } from '../scoring/difficulty';

/** 回答計算の入力 */
export interface AnswerInput {
  optionIndex: number;
  correctAnswer: number;
  speed: number;
  eventId: string;
}

/** 回答結果を計算（純粋関数） */
export function computeAnswerResult(input: AnswerInput): AnswerResult {
  return {
    correct: input.optionIndex === input.correctAnswer,
    speed: input.speed,
    eventId: input.eventId,
  };
}

/**
 * 負債増分を計算（純粋関数）
 *
 * 工程ごとの負債に難易度の倍率を掛け、整数に丸める。
 * 1ミスあたりの最低値がある難易度（Extreme）では、それを下回らない。
 * 緊急対応は、正解すると負債が減り（負の値を返す）、外すと工程より大きく増える。
 */
export function computeDebtDelta(
  isCorrect: boolean,
  eventId: string,
  difficulty: Difficulty = 'normal',
): number {
  if (isCorrect && eventId === 'emergency') return -CONFIG.emergency.successRepayment;
  if (isCorrect || !DEBT_EVENTS[eventId]) return 0;
  const { debtMultiplier, missDebtPenalty } = getDifficultyConfig(difficulty);
  return Math.max(Math.round(getDebtPoints(eventId) * debtMultiplier), missDebtPenalty);
}

/** 次のゲーム統計を計算（純粋関数） */
export function nextGameStats(
  prev: GameStats,
  result: AnswerResult,
  debtDelta: number,
  isRepaying = false,
): GameStats {
  const newCombo = result.correct ? prev.combo + 1 : 0;
  return {
    totalCorrect: prev.totalCorrect + (result.correct ? 1 : 0),
    totalQuestions: prev.totalQuestions + 1,
    speeds: [...prev.speeds, result.speed],
    debt: Math.max(0, prev.debt + debtDelta),
    emergencyCount: prev.emergencyCount + (result.eventId === 'emergency' ? 1 : 0),
    emergencySuccess: prev.emergencySuccess + (result.eventId === 'emergency' && result.correct ? 1 : 0),
    combo: newCombo,
    maxCombo: Math.max(prev.maxCombo, newCombo),
    repayingCorrect: (prev.repayingCorrect ?? 0) + (isRepaying && result.correct ? 1 : 0),
  };
}
