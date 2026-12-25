/**
 * 勉強会モードと復習モードの進行フック
 *
 * 復習モードは勉強会モードの画面を使い、出題元だけを誤答・ブックマークに替える。
 */
import { useState } from 'react';
import { buildReviewPool } from '../../domain/quiz';
import type { ReviewSource } from '../../domain/quiz';
import { BookmarkRepository } from '../../infrastructure/storage/bookmark-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { WrongAnswerRepository } from '../../infrastructure/storage/wrong-answer-repository';
import type { UseGameReturn } from './use-game';
import { useStudy } from './use-study';

const storageAdapter = new LocalStorageAdapter();
const wrongRepo = new WrongAnswerRepository(storageAdapter);
const bookmarkRepo = new BookmarkRepository(storageAdapter);

export function useStudyFlow({ phase, setPhase }: Pick<UseGameReturn, 'phase' | 'setPhase'>) {
  // 復習モードで正解した問題は誤答リストから除去し「克服の可視化」を成立させる
  const study = useStudy({
    onCorrectAnswer: (question) => {
      if (phase === 'review') wrongRepo.remove(question);
    },
  });

  // もう一度ボタンで同じ内容を出し直すために、選んだ内容を保持する
  const [selected, setSelected] = useState<{ tags: string[]; limit: number }>({ tags: [], limit: 10 });
  const [reviewSource, setReviewSource] = useState<ReviewSource | null>(null);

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
  const loadReviewPool = (source: ReviewSource): boolean => {
    const pool = buildReviewPool({
      source,
      wrong: wrongRepo.loadAll(),
      bookmarks: bookmarkRepo.loadAll(),
      allByTag: {}, // タグ別復習は後続タスクで結線
    });
    if (pool.length === 0) return false;
    study.initWithQuestions(pool);
    return true;
  };

  /** 復習開始（review-select で選択されたソースから出題） */
  const startReview = (source: ReviewSource) => {
    if (!loadReviewPool(source)) return;
    setReviewSource(source);
    setPhase('review');
  };

  return {
    study,
    start,
    retry: () => study.init(selected.tags, selected.limit),
    startReview,
    retryReview: () => {
      if (reviewSource) loadReviewPool(reviewSource);
    },
    countWrong: () => wrongRepo.loadAll().length,
    countBookmarks: () => bookmarkRepo.loadAll().length,
  };
}
