/**
 * useGame フックのテスト
 */

// tone モジュールのモック
jest.mock('tone', () => ({
  Synth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  PolySynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  start: jest.fn(),
  now: jest.fn().mockReturnValue(0),
  Transport: { bpm: { value: 120 }, start: jest.fn(), stop: jest.fn(), cancel: jest.fn() },
  Loop: jest.fn().mockImplementation(() => ({
    start: jest.fn().mockReturnThis(),
    stop: jest.fn(),
    dispose: jest.fn(),
  })),
}));

import { renderHook, act } from '@testing-library/react';
import { useGame } from './use-game';
import { INITIAL_GAME_STATS } from '../../domain/constants';
import { WrongAnswerRepository } from '../../infrastructure/storage/wrong-answer-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { makeQuestionKey } from '../../domain/quiz';

/** 各テスト前に localStorage をクリアして誤答記録が汚染しないようにする */
beforeEach(() => {
  localStorage.clear();
});

describe('useGame', () => {
  // ── init ───────────────────────────────────

  describe('init - ゲーム初期化', () => {
    it('init後にstatsが初期値にリセットされる', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      expect(result.current.stats.totalCorrect).toBe(INITIAL_GAME_STATS.totalCorrect);
      expect(result.current.stats.totalQuestions).toBe(INITIAL_GAME_STATS.totalQuestions);
      expect(result.current.stats.debt).toBe(INITIAL_GAME_STATS.debt);
      expect(result.current.stats.speeds).toEqual(INITIAL_GAME_STATS.speeds);
    });

    it('init後にsprintが0にリセットされる', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      expect(result.current.sprint).toBe(0);
    });

    it('init後にlogが空になる', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      expect(result.current.log).toEqual([]);
    });
  });

  // ── begin ──────────────────────────────────

  describe('begin - スプリント開始', () => {
    it('begin後にquizが設定される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      expect(result.current.quiz).not.toBeNull();
      expect(result.current.quiz?.question).toBeDefined();
      expect(result.current.quiz?.options).toHaveLength(4);
    });

    it('begin後にeventsが7個生成される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      expect(result.current.events).toHaveLength(7);
    });

    it('begin後にeventIndexが0になる', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      expect(result.current.eventIndex).toBe(0);
    });

    it('begin後にoptionsがシャッフルされた4要素の配列', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      expect(result.current.options).toHaveLength(4);
      expect(result.current.options.sort()).toEqual([0, 1, 2, 3]);
    });
  });

  // ── answer ─────────────────────────────────

  describe('answer - 回答処理', () => {
    it('正解時にresult.correctがtrueになる', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      const correctAnswer = result.current.quiz!.answer;
      let answerResult: ReturnType<typeof result.current.answer>;

      act(() => {
        answerResult = result.current.answer(correctAnswer);
      });

      expect(answerResult!).not.toBeNull();
      expect(answerResult!.correct).toBe(true);
    });

    it('不正解時にresult.correctがfalseになる', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      const wrongAnswer = (result.current.quiz!.answer + 1) % 4;
      let answerResult: ReturnType<typeof result.current.answer>;

      act(() => {
        answerResult = result.current.answer(wrongAnswer);
      });

      expect(answerResult!).not.toBeNull();
      expect(answerResult!.correct).toBe(false);
    });

    it('回答後にselectedAnswerが設定される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      act(() => {
        result.current.answer(0);
      });

      expect(result.current.selectedAnswer).toBe(0);
    });

    it('2回連続の回答はnullを返す（回答済みガード）', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      act(() => {
        result.current.answer(0);
      });

      let secondAnswer: ReturnType<typeof result.current.answer>;
      act(() => {
        secondAnswer = result.current.answer(1);
      });

      expect(secondAnswer!).toBeNull();
    });

    it('正解でtotalCorrectが増加する', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      const correctAnswer = result.current.quiz!.answer;

      act(() => {
        result.current.answer(correctAnswer);
      });

      expect(result.current.stats.totalCorrect).toBe(1);
      expect(result.current.stats.totalQuestions).toBe(1);
    });

    it('quizがnullの場合はnullを返す', () => {
      const { result } = renderHook(() => useGame());

      // initしないのでquizはnull
      let answerResult: ReturnType<typeof result.current.answer>;
      act(() => {
        answerResult = result.current.answer(0);
      });

      expect(answerResult!).toBeNull();
    });
  });

  // ── advance ────────────────────────────────

  describe('advance - 次のイベントへ進む', () => {
    it('advance成功でtrueを返す', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      // answer first to allow advance
      act(() => {
        result.current.answer(0);
      });

      let advanced: boolean = false;
      act(() => {
        advanced = result.current.advance();
      });

      expect(advanced).toBe(true);
    });

    it('advance後にquizが新しい問題に更新される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      act(() => {
        result.current.answer(0);
      });

      act(() => {
        result.current.advance();
      });

      // 新しい問題が設定される
      expect(result.current.quiz).not.toBeNull();
      expect(result.current.selectedAnswer).toBeNull();
    });
  });

  // ── finish ─────────────────────────────────

  describe('finish - スプリント終了', () => {
    it('finishでSprintSummaryが返る', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      // 1問回答
      act(() => {
        result.current.answer(result.current.quiz!.answer);
      });

      let summary: ReturnType<typeof result.current.finish>;
      act(() => {
        summary = result.current.finish();
      });

      expect(summary!).toBeDefined();
      expect(summary!.sprintNumber).toBe(1); // sprint 0 → sprintNumber 1
      expect(summary!.totalCount).toBeGreaterThanOrEqual(1);
    });

    it('finishでlogにsummaryが追加される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      act(() => {
        result.current.answer(0);
      });

      act(() => {
        result.current.finish();
      });

      expect(result.current.log).toHaveLength(1);
    });
  });

  // ── derived ────────────────────────────────

  describe('derived - 派生統計', () => {
    it('初期状態のderivedはゼロベース', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      expect(result.current.derived.correctRate).toBe(0);
      expect(result.current.derived.averageSpeed).toBe(0);
      expect(result.current.derived.stability).toBe(100);
      expect(result.current.derived.sprintCorrectRates).toEqual([]);
    });

    it('回答後にderivedが更新される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      const correctAnswer = result.current.quiz!.answer;
      act(() => {
        result.current.answer(correctAnswer);
      });

      expect(result.current.derived.correctRate).toBe(100); // 1/1 = 100%
      expect(result.current.derived.averageSpeed).toBeGreaterThanOrEqual(0);
    });
  });

  // ── 誤答自動記録 ────────────────────────────────

  describe('負債の返済', () => {
    it('返済を選んで始めると負債が半分になり、選ばなければ変わらない', () => {
      const { result } = renderHook(() => useGame());
      const stats = { ...INITIAL_GAME_STATS, debt: 21 };
      act(() => result.current.begin(1, stats, {}));
      expect(result.current.stats.debt).toBe(21);
      act(() => result.current.begin(1, stats, {}, true));
      expect(result.current.stats.debt).toBe(10);
    });

    it('返済したスプリントの正解だけが、中断データにも返済中の正解として残る', () => {
      const { result } = renderHook(() => useGame());
      const answerCorrectly = () => act(() => { result.current.answer(result.current.quiz!.answer); });
      act(() => result.current.begin(1, { ...INITIAL_GAME_STATS, debt: 21 }, {}, true));
      answerCorrectly();
      act(() => result.current.begin(2, result.current.stats, {}));
      answerCorrectly();
      expect(result.current.buildSaveState(3).stats).toMatchObject({ totalCorrect: 2, repayingCorrect: 1 });
    });
  });

  describe('中断と再開', () => {
    it.each(['easy', 'hard', 'extreme'] as const)('%s で中断すると、開き直した後の再開でも同じ難易度で続く', (difficulty) => {
      const played = renderHook(() => useGame());
      act(() => played.result.current.init(difficulty));
      const saved = JSON.parse(JSON.stringify(played.result.current.buildSaveState(3)));

      const reopened = renderHook(() => useGame());
      expect(reopened.result.current.difficulty).toBe('normal');
      act(() => reopened.result.current.restoreFromSave(saved));
      expect(reopened.result.current.difficulty).toBe(difficulty);
    });
  });

  describe('誤答自動記録 - WrongAnswerRepository との連携', () => {
    it('game フェーズで不正解のとき誤答が LocalStorage に記録される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      // phase を 'game' に設定してからスプリントを開始する
      act(() => {
        result.current.setPhase('game');
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      const quiz = result.current.quiz!;
      const wrongAnswer = (quiz.answer + 1) % 4;

      act(() => {
        result.current.answer(wrongAnswer);
      });

      const repo = new WrongAnswerRepository(new LocalStorageAdapter());
      const key = makeQuestionKey(quiz);
      expect(repo.loadAll().some((e) => e.key === key)).toBe(true);
    });

    it('game フェーズで正解のとき事前に記録した誤答が LocalStorage から除去される', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      act(() => {
        result.current.setPhase('game');
      });

      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      // 1問目を事前に誤答として記録しておく
      const quiz = result.current.quiz!;
      const repo = new WrongAnswerRepository(new LocalStorageAdapter());
      repo.record(quiz, Date.now());
      const key = makeQuestionKey(quiz);
      expect(repo.loadAll().some((e) => e.key === key)).toBe(true);

      // 正解で答えると記録が除去される
      act(() => {
        result.current.answer(quiz.answer);
      });

      expect(repo.loadAll().some((e) => e.key === key)).toBe(false);
    });

    it('title フェーズで回答しても誤答は記録されない', () => {
      const { result } = renderHook(() => useGame());

      act(() => {
        result.current.init();
      });

      // phase は 'title'（init 後のデフォルト）のまま begin する
      act(() => {
        result.current.begin(0, result.current.stats, result.current.usedQuestions);
      });

      const quiz = result.current.quiz!;
      const wrongAnswer = (quiz.answer + 1) % 4;

      act(() => {
        result.current.answer(wrongAnswer);
      });

      const repo = new WrongAnswerRepository(new LocalStorageAdapter());
      const key = makeQuestionKey(quiz);
      expect(repo.loadAll().some((e) => e.key === key)).toBe(false);
    });
  });
});
