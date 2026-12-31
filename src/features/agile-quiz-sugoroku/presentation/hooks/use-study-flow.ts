/**
 * 勉強会モードと復習モードの進行フック
 *
 * 復習モードは勉強会モードの画面を使い、出題元だけを誤答・ブックマーク・1つのジャンルに替える。
 */
import { useState } from 'react';
import { buildReviewPool, buildStudyPool, toReviewQuestions } from '../../domain/quiz';
import type { ReviewSource } from '../../domain/quiz';
import type { AnswerResultWithDetail, Question } from '../../domain/types';
import { BookmarkRepository } from '../../infrastructure/storage/bookmark-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { WrongAnswerRepository } from '../../infrastructure/storage/wrong-answer-repository';
import type { UseGameReturn } from './use-game';
import { useStudy } from './use-study';

const storageAdapter = new LocalStorageAdapter();
const wrongRepo = new WrongAnswerRepository(storageAdapter);
const bookmarkRepo = new BookmarkRepository(storageAdapter);

/** ジャンルから復習するときの、1回の問題数の上限 */
export const REVIEW_TAG_LIMIT = 10;

export function useStudyFlow({ phase, setPhase }: Pick<UseGameReturn, 'phase' | 'setPhase'>) {
  // 復習モードで正解した問題は誤答リストから除去し「克服の可視化」を成立させる
  const study = useStudy({
    onCorrectAnswer: (question) => {
      if (phase === 'review') wrongRepo.remove(question);
    },
  });

  // もう一度ボタンで同じ内容を出し直すために、選んだ内容を保持する
  const [selected, setSelected] = useState<{ tags: string[]; limit: number }>({ tags: [], limit: 10 });
  const [review, setReview] = useState<{ source: ReviewSource; tagId?: string } | { questions: Question[] } | null>(null);

  /** 勉強会モード開始 */
  const start = (tags: string[], limit: number) => {
    setSelected({ tags, limit });
    study.init(tags, limit);
    setPhase('study');
  };

  /**
   * 復習する問題を組み立てて出題を始める。
   * 1問も無い場合は何もせず false を返す（空画面の表示を防ぐ）。
   */
  const loadReviewPool = (source: ReviewSource, tagId?: string): boolean => {
    const pool = buildReviewPool({
      source,
      tagId,
      wrong: wrongRepo.loadAll(),
      bookmarks: bookmarkRepo.loadAll(),
      allByTag: tagId ? { [tagId]: buildStudyPool([tagId], { limit: REVIEW_TAG_LIMIT, randomFn: Math.random }) } : {},
    });
    if (pool.length === 0) return false;
    study.initWithQuestions(pool);
    return true;
  };

  /** 復習開始（review-select で選択されたソースから出題） */
  const startReview = (source: ReviewSource, tagId?: string) => {
    if (!loadReviewPool(source, tagId)) return;
    setReview({ source, tagId });
    setPhase('review');
  };

  /** 遊び終えた回で間違えた問題だけを復習する */
  const startMistakeReview = (mistakes: readonly AnswerResultWithDetail[]) => {
    if (mistakes.length === 0) return;
    const questions = toReviewQuestions(mistakes);
    study.initWithQuestions(questions);
    setReview({ questions });
    setPhase('review');
  };

  /** 直前の復習と同じ内容を出し直す */
  const retryReview = () => {
    if (!review) return;
    if ('questions' in review) study.initWithQuestions(review.questions);
    else loadReviewPool(review.source, review.tagId);
  };

  return {
    study,
    start,
    retry: () => study.init(selected.tags, selected.limit),
    startReview,
    startMistakeReview,
    retryReview,
    countWrong: () => wrongRepo.loadAll().length,
    countBookmarks: () => bookmarkRepo.loadAll().length,
  };
}
