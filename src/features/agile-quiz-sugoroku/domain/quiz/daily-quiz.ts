/**
 * Agile Quiz Sugoroku - デイリークイズ選出ロジック
 *
 * 日付シードに基づき決定論的に 5 問を選出する。
 * ストレージ処理は infrastructure/storage/daily-quiz-service.ts を参照。
 */
import { shuffle } from '../../../../shared/utils/math-utils';
import { Question } from '../types';
import { QUESTIONS } from './questions';

// ── シード付きランダム ────────────────────────────────────

/**
 * 日付からシード値を生成する
 */
export const dateSeed = (date: Date): number => {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return y * 10000 + m * 100 + d;
};

/**
 * シード付き疑似乱数生成器（xorshift32）
 */
export const seededRandom = (seed: number): (() => number) => {
  let state = seed | 0;
  if (state === 0) state = 1;
  return () => {
    state ^= state << 13;
    state ^= state >> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
};

// ── 問題選出 ──────────────────────────────────────────────

/** 全カテゴリの問題をフラットにまとめる */
const getAllQuestions = (): Question[] => {
  return Object.values(QUESTIONS).flat();
};

/** 選択肢を並べ替え、正解の位置を付け替える（問題データは正解がすべて先頭にある） */
const shuffleOptions = (question: Question, randomFn: () => number): Question => {
  const order = shuffle(question.options.map((_, index) => index), randomFn);
  return {
    ...question,
    options: order.map(index => question.options[index]),
    answer: order.indexOf(question.answer),
  };
};

/**
 * 日付に基づいて5問を選出する
 *
 * 選択肢の並びも日付から決まる乱数で決め、同じ日なら全員に同じ並びを出す。
 */
export const getDailyQuestions = (date: Date): Question[] => {
  const rng = seededRandom(dateSeed(date));
  return shuffle(getAllQuestions(), rng)
    .slice(0, 5)
    .map(question => shuffleOptions(question, rng));
};
