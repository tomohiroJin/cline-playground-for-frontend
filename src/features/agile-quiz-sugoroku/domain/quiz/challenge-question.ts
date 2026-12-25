/**
 * チャレンジの出題（純粋関数）
 *
 * 正解を重ねるほど、難しい問題を出す。
 */
import type { Question, QuestionLevel, QuestionsByCategory } from '../types';
import { shuffle } from '../../../../shared/utils/math-utils';
import { pickQuestion } from './question-picker';

/** この正解数から、難度2の問題を出す */
export const CHALLENGE_LEVEL2_FROM = 5;

/** この正解数から、難度3の問題を出す */
export const CHALLENGE_LEVEL3_FROM = 10;

/** 正解数に応じた、次の問題の難度 */
export function getChallengeLevel(correctCount: number): QuestionLevel {
  if (correctCount >= CHALLENGE_LEVEL3_FROM) return 3;
  if (correctCount >= CHALLENGE_LEVEL2_FROM) return 2;
  return 1;
}

/** 目標の難度に近い順（同じだけ離れていれば難しい方が先） */
const LEVELS_BY_CLOSENESS: Record<QuestionLevel, readonly QuestionLevel[]> = {
  1: [1, 2, 3],
  2: [2, 3, 1],
  3: [3, 2, 1],
};

/** pickChallengeQuestion のオプション */
export interface PickChallengeQuestionOptions {
  /** カテゴリごとの使用済み問題インデックス */
  usedByCategory: Readonly<Record<string, ReadonlySet<number>>>;
  /** ここまでの正解数 */
  correctCount: number;
  /** 乱数生成関数 */
  randomFn: () => number;
}

/**
 * 全カテゴリの未使用の問題から、正解数に応じた難度の1問を選ぶ
 *
 * 目標の難度が残っていなければ近い難度から選び、全問を使い切っていれば null を返す。
 */
export function pickChallengeQuestion(
  questionsByCategory: QuestionsByCategory,
  { usedByCategory, correctCount, randomFn }: PickChallengeQuestionOptions,
): { category: string; question: Question; index: number } | null {
  const categories = shuffle(Object.keys(questionsByCategory), randomFn);

  for (const level of LEVELS_BY_CLOSENESS[getChallengeLevel(correctCount)]) {
    for (const category of categories) {
      const questions = questionsByCategory[category];
      const used = usedByCategory[category];
      // 難度の違う問題も「使えない」ものとして外す
      const excluded = new Set(
        questions.flatMap((q, i) => (used?.has(i) || (q.level ?? 1) !== level ? [i] : [])),
      );
      if (excluded.size >= questions.length) continue;
      return { category, ...pickQuestion(questions, { usedIndices: excluded, randomFn }) };
    }
  }
  return null;
}
