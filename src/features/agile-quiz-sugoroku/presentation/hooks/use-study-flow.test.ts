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

describe('useStudyFlow - 遊び終えた回の間違いの復習', () => {
  beforeEach(() => localStorage.clear());

  const mistake = QUESTIONS.planning[0];
  const mistakes = [{
    questionText: mistake.question, options: mistake.options, selectedAnswer: 2, correctAnswer: mistake.answer,
    correct: false, tags: mistake.tags ?? [], explanation: mistake.explanation, eventId: 'planning',
  }];

  it('その回で間違えた問題だけを出し、正解すると誤答の一覧から外す', () => {
    const wrongRepo = new WrongAnswerRepository(new LocalStorageAdapter());
    wrongRepo.record(mistake, 0);
    wrongRepo.record(QUESTIONS.planning[1], 0);
    const setPhase = jest.fn();
    const { result } = renderHook(() => useStudyFlow({ phase: 'review', setPhase }));
    act(() => result.current.startMistakeReview(mistakes));
    expect(setPhase).toHaveBeenCalledWith('review');
    expect(result.current.study.questions.map(q => q.question)).toEqual([mistake.question]);

    act(() => result.current.study.answer(mistake.answer));
    expect(wrongRepo.loadAll().map(e => e.question.question)).toEqual([QUESTIONS.planning[1].question]);

    act(() => result.current.retryReview());
    expect(result.current.study.questions.map(q => q.question)).toEqual([mistake.question]);
  });

  it('間違いが無ければ始めない', () => {
    const setPhase = jest.fn();
    const { result } = renderHook(() => useStudyFlow({ phase: 'result', setPhase }));
    act(() => result.current.startMistakeReview([]));
    expect(setPhase).not.toHaveBeenCalled();
  });
});
