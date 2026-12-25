/**
 * クイズ・問題に関するドメイン型定義
 */

/** 問題の難度（1: 用語の意味や定義、2: 目的や使い分け、3: 状況での判断や比較） */
export type QuestionLevel = 1 | 2 | 3;

/** クイズ問題 */
export interface Question {
  question: string;
  options: string[];
  answer: number;
  /** 難度（保存済みの古い問題には無い） */
  level?: QuestionLevel;
  tags?: string[];
  explanation?: string;
}

/** カテゴリ別の問題データ */
export type QuestionsByCategory = {
  [key: string]: Question[];
};

/** 回答結果 */
export interface AnswerResult {
  correct: boolean;
  speed: number;
  eventId: string;
}

/** 回答結果の詳細（タグ・問題情報付き） */
export interface AnswerResultWithDetail {
  questionText: string;
  options: string[];
  selectedAnswer: number;
  correctAnswer: number;
  correct: boolean;
  tags: string[];
  explanation?: string;
  eventId: string;
}

/** ジャンル別統計 */
export interface TagStats {
  [tagId: string]: {
    correct: number;
    total: number;
  };
}
