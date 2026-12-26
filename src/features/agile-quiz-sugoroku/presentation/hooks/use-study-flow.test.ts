/**
 * 復習モードの進行のテスト（ジャンル別）
 */
import { act, renderHook } from '@testing-library/react';
import { QUESTIONS } from '../../domain/quiz/questions';
import { WrongAnswerRepository } from '../../infrastructure/storage/wrong-answer-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { REVIEW_TAG_LIMIT, useStudyFlow } from './use-study-flow';

describe('useStudyFlow - ジャンルから復習', () => {
  beforeEach(() => localStorage.clear());

  const startTagReview = () => {
    const setPhase = jest.fn();
    const hook = renderHook(() => useStudyFlow({ phase: 'review', setPhase }));
    act(() => hook.result.current.startReview('tag', 'sre'));
    return { ...hook, setPhase };
  };

  it('選んだジャンルの問題だけを、上限まで出す', () => {
    const { result, setPhase } = startTagReview();
    const { questions } = result.current.study;
    expect(questions).toHaveLength(REVIEW_TAG_LIMIT);
    expect(questions.every(q => q.tags?.includes('sre'))).toBe(true);
    expect(setPhase).toHaveBeenCalledWith('review');
  });

  it('「もう一度」でも同じジャンルから出す', () => {
    const { result } = startTagReview();
    act(() => result.current.study.finish());
    act(() => result.current.retryReview());
    expect(result.current.study.finished).toBe(false);
    expect(result.current.study.questions.every(q => q.tags?.includes('sre'))).toBe(true);
  });

  it('正解した問題は、誤答リストから外れる', () => {
    const repo = new WrongAnswerRepository(new LocalStorageAdapter());
    Object.values(QUESTIONS).flat().filter(q => q.tags?.includes('sre')).forEach((q, i) => repo.record(q, i));
    const before = repo.loadAll().length;
    const { result } = startTagReview();
    act(() => result.current.study.answer(result.current.study.currentQuestion?.answer ?? -1));
    expect(repo.loadAll()).toHaveLength(before - 1);
  });

  it('知らないジャンルでは始めない', () => {
    const setPhase = jest.fn();
    const { result } = renderHook(() => useStudyFlow({ phase: 'review-select', setPhase }));
    act(() => result.current.startReview('tag', 'unknown'));
    expect(setPhase).not.toHaveBeenCalled();
  });
});
