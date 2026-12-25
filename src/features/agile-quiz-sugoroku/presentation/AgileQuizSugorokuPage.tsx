/**
 * Agile Quiz Sugoroku ゲームページ
 */
import React, { useState, useMemo, useEffect, useCallback } from 'react';

import type {
  SprintSummary,
  SaveState,
  StoryEntry,
  EndingEntry,
  Difficulty,
  AchievementDefinition,
} from '../domain/types';
import { CONFIG } from '../domain/constants';
import { getDifficultyConfig, calculateGradeWithDifficulty } from '../domain/scoring';
import { checkAchievements } from '../domain/achievement';
import { classifyTeamType } from '../domain/team';
import { buildReviewPool } from '../domain/quiz';
import type { ReviewSource } from '../domain/quiz';
import { getStoriesForSprintCount } from '../domain/narrative/story-data';
import { getEndingStories } from '../domain/narrative/ending-data';
import { createDefaultAudioActions } from '../infrastructure/audio/audio-actions';
import { useGame, useCountdown, useFade, useStudy, useChallenge, useScrollToTop } from './hooks';
import { LocalStorageAdapter } from '../infrastructure/storage/local-storage-adapter';
import { GameResultRepository } from '../infrastructure/storage/game-repository';
import { SaveRepository } from '../infrastructure/storage/save-repository';
import { AchievementRepository } from '../infrastructure/storage/achievement-repository';
import { HistoryRepository } from '../infrastructure/storage/history-repository';
import { ChallengeRepository } from '../infrastructure/storage/challenge-repository';
import { WrongAnswerRepository } from '../infrastructure/storage/wrong-answer-repository';
import { BookmarkRepository } from '../infrastructure/storage/bookmark-repository';
import {
  TitleScreen,
  SprintStartScreen,
  QuizScreen,
  RetrospectiveScreen,
  ResultScreen,
  StudySelectScreen,
  StudyScreen,
  StudyResultScreen,
  GuideScreen,
  StoryScreen,
  AchievementScreen,
  AchievementToast,
  HistoryScreen,
  ChallengeQuizScreen,
  ChallengeResultScreen,
  DailyQuizScreen,
  ReviewSelectScreen,
} from './components';

/** 有効な難易度値 */
const VALID_DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard', 'extreme'] as const;

/** 文字列が有効な Difficulty 値かどうかを判定する型ガード */
const isDifficulty = (value: string): value is Difficulty =>
  (VALID_DIFFICULTIES as readonly string[]).includes(value);

const audio = createDefaultAudioActions();

const storageAdapter = new LocalStorageAdapter();
const gameResultRepo = new GameResultRepository(storageAdapter);
const saveRepo = new SaveRepository(storageAdapter);
const achievementRepo = new AchievementRepository(storageAdapter);
const historyRepo = new HistoryRepository(storageAdapter);
const challengeRepo = new ChallengeRepository(storageAdapter);
const wrongRepo = new WrongAnswerRepository(storageAdapter);
const bookmarkRepo = new BookmarkRepository(storageAdapter);

/**
 * Agile Quiz Sugoroku ゲームコンポーネント
 */
const AgileQuizSugorokuPage: React.FC = () => {
  const game = useGame(audio);
  const fade = useFade();
  // 復習モードで正解した問題は誤答リストから除去し「克服の可視化」を成立させる
  const study = useStudy({
    onCorrectAnswer: (question) => {
      if (game.phase === 'review') wrongRepo.remove(question);
    },
  });
  const challenge = useChallenge();

  // 画面か問題が変わったら先頭から見せる（回答しただけでは動かさない）
  useScrollToTop([
    game.phase,
    game.sprint,
    game.eventIndex,
    study.currentIndex,
    study.finished,
    challenge.quiz?.question,
  ].join(':'));

  // 初回ロード時にマイグレーション実行
  useEffect(() => {
    historyRepo.migrateLastResultToHistory();
  }, []);

  // アンマウント時にBGMを停止
  useEffect(() => {
    return () => {
      audio.onBgmStop();
    };
  }, []);

  // 難易度に応じた制限時間
  const difficultyConfig = useMemo(() => getDifficultyConfig(game.difficulty), [game.difficulty]);

  const countdown = useCountdown(difficultyConfig.timeLimit, {
    onExpire: () => game.answer(-1),
    onTick: audio.onTick,
  });

  // チャレンジモード用タイマー
  const challengeCountdown = useCountdown(CONFIG.timeLimit, {
    onExpire: () => challenge.answer(-1),
    onTick: audio.onTick,
  });

  const [retrospective, setRetrospective] = useState<SprintSummary | null>(null);

  // 実績トースト
  const [newAchievements, setNewAchievements] = useState<AchievementDefinition[]>([]);

  // スプリント数（タイトル画面で選択、デフォルトはCONFIG.sprintCount）
  const [sprintCount, setSprintCount] = useState<number>(CONFIG.sprintCount);

  // ストーリー関連の状態
  const [stories, setStories] = useState<StoryEntry[]>([]);
  const [currentStory, setCurrentStory] = useState<StoryEntry | null>(null);

  // エンディング関連の状態
  const [endingStories, setEndingStories] = useState<EndingEntry[]>([]);
  const [currentEndingIndex, setCurrentEndingIndex] = useState(0);

  // 勉強会モード用の選択済みタグを保持
  const [studySelectedTags, setStudySelectedTags] = useState<string[]>([]);
  const [studyLimit, setStudyLimit] = useState(10);

  /** スプリント番号に対応するストーリーがあればストーリーフェーズへ遷移 */
  const transitionToStoryOrSprint = (sprintIndex: number, storyList: StoryEntry[]) => {
    const story = storyList[sprintIndex];
    if (story) {
      setCurrentStory(story);
      game.setPhase('story');
    } else {
      game.setPhase('sprint-start');
    }
    fade.trigger();
  };

  /** ゲーム開始 */
  const handleStart = (selectedSprintCount: number, selectedDifficulty?: string) => {
    setSprintCount(selectedSprintCount);
    const storyList = getStoriesForSprintCount(selectedSprintCount);
    setStories(storyList);
    audio.onInit();
    audio.onStart();
    game.init(selectedDifficulty && isDifficulty(selectedDifficulty) ? selectedDifficulty : 'normal');
    transitionToStoryOrSprint(0, storyList);
  };

  /** ストーリー完了/スキップ → スプリント開始画面へ */
  const handleStoryComplete = () => {
    setCurrentStory(null);
    game.setPhase('sprint-start');
    fade.trigger();
  };

  /** スプリント開始 */
  const handleBegin = () => {
    game.begin(game.sprint, game.stats, game.usedQuestions);
    game.setPhase('game');
    countdown.start();
    audio.onBgmStart();
    fade.trigger();
  };

  /** 回答 */
  const handleAnswer = (optionIndex: number) => {
    const result = game.answer(optionIndex);
    if (result) {
      countdown.stop();
      // コンボ効果音
      if (result.correct && game.stats.combo >= 3) {
        setTimeout(() => audio.onCombo(), 200);
      }
    }
  };

  /** 次へ */
  const handleNext = () => {
    if (game.advance()) {
      countdown.start();
      fade.trigger();
    } else {
      audio.onBgmStop();
      setRetrospective(game.finish());
      game.setPhase('retro');
      fade.trigger();
    }
  };

  // エンディング完了後に結果保存で再利用するため、判定済みチームタイプを保持
  const [classifiedTeamType, setClassifiedTeamType] = useState<ReturnType<typeof classifyTeamType> | null>(null);

  /** 現在のゲーム状態からチームタイプを判定 */
  const buildClassifyStats = () => ({
    stab: game.derived.stability,
    debt: game.stats.debt,
    emSuc: game.stats.emergencySuccess,
    sc: game.derived.sprintCorrectRates,
    tp: game.derived.correctRate,
    spd: game.derived.averageSpeed,
  });

  /** ゲーム結果を保存して結果画面へ遷移 */
  const transitionToResult = () => {
    audio.onResult();
    const grade = calculateGradeWithDifficulty(
      game.derived.correctRate,
      game.derived.stability,
      game.derived.averageSpeed,
      game.difficulty,
    );
    // エンディングで判定済みのチームタイプを再利用
    const teamType = classifiedTeamType ?? classifyTeamType(buildClassifyStats());
    const resultData = {
      totalCorrect: game.stats.totalCorrect,
      totalQuestions: game.stats.totalQuestions,
      correctRate: game.derived.correctRate,
      averageSpeed: game.derived.averageSpeed,
      stability: game.derived.stability,
      debt: game.stats.debt,
      maxCombo: game.stats.maxCombo,
      tagStats: game.tagStats,
      incorrectQuestions: game.incorrectQuestions.map((q) => ({
        questionText: q.questionText,
        options: q.options,
        selectedAnswer: q.selectedAnswer,
        correctAnswer: q.correctAnswer,
        tags: q.tags,
        explanation: q.explanation,
      })),
      sprintLog: game.log,
      grade: grade.grade,
      gradeLabel: grade.label,
      teamTypeId: teamType.id,
      teamTypeName: teamType.name,
      timestamp: Date.now(),
    };
    gameResultRepo.save(resultData);

    // 履歴に保存
    historyRepo.save(HistoryRepository.toHistoryEntry(resultData));

    // 実績判定
    const unlockedIds = achievementRepo.getUnlockedIds();
    const history = historyRepo.loadAll();
    const newlyUnlocked = checkAchievements({
      result: resultData,
      sprintCorrectRates: game.derived.sprintCorrectRates,
      unlockedIds,
      history,
      now: new Date(),
    });
    // 実績をストレージに保存
    const now = Date.now();
    newlyUnlocked.forEach(a => achievementRepo.saveUnlock(a.id, now));
    if (newlyUnlocked.length > 0) {
      setNewAchievements(newlyUnlocked);
    }

    game.setPhase('result');
    fade.trigger();
  };

  /** 振り返り後 */
  const handleAfterRetro = () => {
    const nextSprint = game.sprint + 1;
    if (nextSprint >= sprintCount) {
      // チームタイプを判定してエンディングストーリーを設定
      const teamType = classifyTeamType(buildClassifyStats());
      setClassifiedTeamType(teamType);
      const endings = getEndingStories(teamType.id);
      setEndingStories(endings);
      setCurrentEndingIndex(0);
      game.setPhase('ending');
      fade.trigger();
    } else {
      game.setSprint(nextSprint);
      transitionToStoryOrSprint(nextSprint, stories);
    }
  };

  /** エンディングストーリー完了 → 次のエンディングまたは結果画面へ */
  const handleEndingComplete = () => {
    const nextIndex = currentEndingIndex + 1;
    if (nextIndex < endingStories.length) {
      // 次のエンディングストーリー（共通→エピローグ）
      setCurrentEndingIndex(nextIndex);
      fade.trigger();
    } else {
      // 全エンディング完了 → 結果画面へ
      transitionToResult();
    }
  };

  /** エンディングスキップ → 結果画面へ */
  const handleEndingSkip = () => {
    transitionToResult();
  };

  /** セーブデータから再開 */
  const handleResume = (saveState: SaveState) => {
    setSprintCount(saveState.sprintCount);
    const storyList = getStoriesForSprintCount(saveState.sprintCount);
    setStories(storyList);
    game.restoreFromSave(saveState);
    // セーブデータ復元時はストーリーをスキップしてスプリント開始画面へ
    game.setPhase('sprint-start');
    fade.trigger();
  };

  /** 振り返り画面で保存して中断 */
  const handleSave = () => {
    const saveState = game.buildSaveState(sprintCount);
    saveRepo.save(saveState);
    // タイトル画面に戻る（少し遅延して遷移）
    setTimeout(() => {
      audio.onBgmStop();
      game.setPhase('title');
      fade.trigger();
    }, 500);
  };

  /** リプレイ */
  const handleReplay = () => {
    audio.onBgmStop();
    game.setPhase('title');
    fade.trigger();
  };

  /** 勉強会モード画面へ */
  const handleStudyMode = () => {
    game.setPhase('study-select');
  };

  /** ガイド画面へ */
  const handleGuide = () => {
    game.setPhase('guide');
  };

  /** 実績画面へ */
  const handleAchievements = () => {
    game.setPhase('achievements');
  };

  /** 履歴画面へ */
  const handleHistory = () => {
    game.setPhase('history');
  };

  /** デイリークイズ画面へ */
  const handleDailyQuiz = () => {
    game.setPhase('daily-quiz');
  };

  /** チャレンジモード開始 */
  const handleChallenge = () => {
    audio.onInit();
    challenge.init();
    challengeCountdown.start();
    game.setPhase('challenge');
  };

  /** チャレンジモード回答 */
  const handleChallengeAnswer = (optionIndex: number) => {
    const result = challenge.answer(optionIndex);
    if (result) {
      challengeCountdown.stop();
      if (result.correct && challenge.combo >= 3) {
        setTimeout(() => audio.onCombo(), 200);
      }
    }
  };

  /** チャレンジモード次へ */
  const handleChallengeNext = () => {
    if (challenge.isGameOver) {
      challengeRepo.saveHighScore(challenge.correctCount);
      game.setPhase('challenge-result');
    } else {
      challenge.next();
      challengeCountdown.start();
    }
  };

  /** チャレンジモードリトライ */
  const handleChallengeRetry = () => {
    challenge.init();
    challengeCountdown.start();
    game.setPhase('challenge');
  };

  /** BGM不要の画面からタイトルに戻る */
  const handleBackToTitle = () => {
    game.setPhase('title');
    fade.trigger();
  };

  /** 勉強会モード開始 */
  const handleStudyStart = (selectedTags: string[], limit: number) => {
    setStudySelectedTags(selectedTags);
    setStudyLimit(limit);
    study.init(selectedTags, limit);
    game.setPhase('study');
  };

  /** 勉強会モード回答 */
  const handleStudyAnswer = (optionIndex: number) => {
    study.answer(optionIndex);
  };

  /** 勉強会モード次へ */
  const handleStudyNext = () => {
    study.next();
  };

  /** 勉強会モード終了 */
  const handleStudyFinish = () => {
    study.finish();
  };

  /** 勉強会モードもう一度 */
  const handleStudyRetry = () => {
    study.init(studySelectedTags, studyLimit);
  };

  // 復習モードで選択中のソース（もう一度ボタンで再構築するため保持）
  const [reviewSource, setReviewSource] = useState<ReviewSource | null>(null);

  /**
   * 復習プールを組み立てて学習フックに渡すヘルパー。
   * プールが空の場合は遷移せず false を返す（空画面の表示を防ぐ）。
   */
  const loadReviewPool = useCallback((source: ReviewSource): boolean => {
    const pool = buildReviewPool({
      source,
      wrong: wrongRepo.loadAll(),
      bookmarks: bookmarkRepo.loadAll(),
      allByTag: {}, // タグ別復習は後続タスクで結線
    });
    if (pool.length === 0) return false;
    study.initWithQuestions(pool);
    return true;
  }, [study]);

  /** 復習開始（review-select で選択されたソースから出題） */
  const handleStartReview = useCallback((source: ReviewSource) => {
    if (!loadReviewPool(source)) return;
    setReviewSource(source);
    game.setPhase('review');
  }, [loadReviewPool, game]);

  /** 復習モードもう一度（同じソースで再構築） */
  const handleReviewRetry = () => {
    if (reviewSource) loadReviewPool(reviewSource);
  };

  /** EndingEntry を StoryScreen 用の StoryEntry に変換 */
  const currentEndingAsStory = useMemo((): StoryEntry | undefined => {
    if (game.phase !== 'ending' || endingStories.length === 0) return undefined;
    const entry = endingStories[currentEndingIndex];
    if (!entry) return undefined;
    return {
      sprintNumber: 0,
      title: entry.title,
      narratorId: 'taka',
      lines: entry.lines,
      imageKey: entry.imageKey,
    };
  }, [game.phase, endingStories, currentEndingIndex]);

  // 結果画面用のデータ
  const resultData = useMemo(() => {
    if (game.phase !== 'result') return null;
    return {
      derived: game.derived,
      stats: game.stats,
      log: game.log,
      tagStats: game.tagStats,
      incorrectQuestions: game.incorrectQuestions,
    };
  }, [game.phase, game.derived, game.stats, game.log, game.tagStats, game.incorrectQuestions]);

  return (
    <div>
      {game.phase === 'title' && (
        <TitleScreen
          onStart={handleStart}
          onResume={handleResume}
          onStudy={handleStudyMode}
          onGuide={handleGuide}
          onAchievements={handleAchievements}
          onHistory={handleHistory}
          onChallenge={handleChallenge}
          onDailyQuiz={handleDailyQuiz}
          onReview={() => game.setPhase('review-select')}
        />
      )}

      {game.phase === 'story' && currentStory && (
        <StoryScreen
          sprintNumber={game.sprint + 1}
          storyData={currentStory}
          onComplete={handleStoryComplete}
          onSkip={handleStoryComplete}
        />
      )}

      {game.phase === 'sprint-start' && (
        <SprintStartScreen
          sprint={game.sprint}
          sprintCount={sprintCount}
          stats={game.stats}
          derived={game.derived}
          visible={fade.visible}
          onBegin={handleBegin}
        />
      )}

      {game.phase === 'game' && game.quiz && (
        <QuizScreen
          sprint={game.sprint}
          sprintCount={sprintCount}
          eventIndex={game.eventIndex}
          events={game.events}
          quiz={game.quiz}
          options={game.options}
          selectedAnswer={game.selectedAnswer}
          stats={game.stats}
          timer={countdown.time}
          timeLimit={difficultyConfig.timeLimit}
          visible={fade.visible}
          onAnswer={handleAnswer}
          onNext={handleNext}
          quizIndex={game.quizIndex}
        />
      )}

      {game.phase === 'retro' && retrospective && (
        <RetrospectiveScreen
          summary={retrospective}
          log={game.log}
          stats={game.stats}
          sprint={game.sprint}
          visible={fade.visible}
          onNext={handleAfterRetro}
          onSave={handleSave}
          sprintCount={sprintCount}
        />
      )}

      {game.phase === 'ending' && currentEndingAsStory && (
        <StoryScreen
          sprintNumber={sprintCount}
          storyData={currentEndingAsStory}
          onComplete={handleEndingComplete}
          onSkip={handleEndingSkip}
          headerLabel="Ending"
        />
      )}

      {game.phase === 'result' && resultData && (
        <ResultScreen
          derived={resultData.derived}
          stats={resultData.stats}
          log={resultData.log}
          onReplay={handleReplay}
          tagStats={resultData.tagStats}
          incorrectQuestions={resultData.incorrectQuestions}
          sprintCount={sprintCount}
          difficulty={game.difficulty}
        />
      )}

      {game.phase === 'guide' && (
        <GuideScreen onBack={handleBackToTitle} />
      )}

      {game.phase === 'study-select' && (
        <StudySelectScreen
          onStart={handleStudyStart}
          onBack={handleBackToTitle}
        />
      )}

      {game.phase === 'study' && !study.finished && study.currentQuestion && (
        <StudyScreen
          question={study.currentQuestion}
          currentIndex={study.currentIndex}
          totalCount={study.questions.length}
          selectedAnswer={study.selectedAnswer}
          answered={study.answered}
          onAnswer={handleStudyAnswer}
          onNext={handleStudyNext}
          onFinish={handleStudyFinish}
        />
      )}

      {game.phase === 'study' && study.finished && (
        <StudyResultScreen
          tagStats={study.tagStats}
          incorrectQuestions={study.incorrectQuestions}
          totalCorrect={study.totalCorrect}
          totalAnswered={study.totalAnswered}
          onRetry={handleStudyRetry}
          onBack={handleBackToTitle}
        />
      )}

      {game.phase === 'review-select' && (
        <ReviewSelectScreen
          wrongCount={wrongRepo.loadAll().length}
          bookmarkCount={bookmarkRepo.loadAll().length}
          onSelectSource={handleStartReview}
          onBack={handleBackToTitle}
        />
      )}

      {/* 復習モードは勉強会モードの画面を再利用する。終了後はタイトルへ戻る */}
      {game.phase === 'review' && !study.finished && study.currentQuestion && (
        <StudyScreen
          question={study.currentQuestion}
          currentIndex={study.currentIndex}
          totalCount={study.questions.length}
          selectedAnswer={study.selectedAnswer}
          answered={study.answered}
          onAnswer={handleStudyAnswer}
          onNext={handleStudyNext}
          onFinish={handleStudyFinish}
        />
      )}

      {game.phase === 'review' && study.finished && (
        <StudyResultScreen
          tagStats={study.tagStats}
          incorrectQuestions={study.incorrectQuestions}
          totalCorrect={study.totalCorrect}
          totalAnswered={study.totalAnswered}
          onRetry={handleReviewRetry}
          onBack={handleBackToTitle}
        />
      )}

      {game.phase === 'achievements' && (
        <AchievementScreen onBack={handleBackToTitle} />
      )}

      {game.phase === 'history' && (
        <HistoryScreen onBack={handleBackToTitle} />
      )}

      {game.phase === 'challenge' && challenge.quiz && (
        <ChallengeQuizScreen
          quiz={challenge.quiz}
          options={challenge.options}
          selectedAnswer={challenge.selectedAnswer}
          combo={challenge.combo}
          maxCombo={challenge.maxCombo}
          correctCount={challenge.correctCount}
          isGameOver={challenge.isGameOver}
          timer={challengeCountdown.time}
          onAnswer={handleChallengeAnswer}
          onNext={handleChallengeNext}
        />
      )}

      {game.phase === 'daily-quiz' && (
        <DailyQuizScreen onBack={handleBackToTitle} />
      )}

      {game.phase === 'challenge-result' && (
        <ChallengeResultScreen
          correctCount={challenge.correctCount}
          maxCombo={challenge.maxCombo}
          onRetry={handleChallengeRetry}
          onBack={handleBackToTitle}
        />
      )}

      {/* 実績トースト */}
      <AchievementToast
        achievements={newAchievements}
        onComplete={() => setNewAchievements([])}
      />
    </div>
  );
};

export default AgileQuizSugorokuPage;
