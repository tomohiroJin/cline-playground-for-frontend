/**
 * Agile Quiz Sugoroku ゲームページ
 *
 * 画面（phase）ごとの表示を受け持つ。進行は各モードのフックに任せる。
 */
import React, { useEffect } from 'react';

import { createDefaultAudioActions } from '../infrastructure/audio/audio-actions';
import { computeDebtDelta } from '../domain/quiz';
import { HistoryRepository } from '../infrastructure/storage/history-repository';
import { LocalStorageAdapter } from '../infrastructure/storage/local-storage-adapter';
import { useGame, useFade, useScrollToTop, useSprintFlow, useStudyFlow, useChallengeFlow } from './hooks';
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

const audio = createDefaultAudioActions();
const historyRepo = new HistoryRepository(new LocalStorageAdapter());

/**
 * Agile Quiz Sugoroku ゲームコンポーネント
 */
const AgileQuizSugorokuPage: React.FC = () => {
  const game = useGame(audio);
  const fade = useFade();
  const sprintFlow = useSprintFlow(game, audio, fade.trigger);
  const studyFlow = useStudyFlow(game);
  const challengeFlow = useChallengeFlow(game, audio);
  const { sprintCount } = sprintFlow;
  const { study } = studyFlow;
  const { challenge } = challengeFlow;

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

  /** BGM不要の画面からタイトルに戻る */
  const handleBackToTitle = () => {
    game.setPhase('title');
    fade.trigger();
  };

  return (
    <div>
      {game.phase === 'title' && (
        <TitleScreen
          onStart={sprintFlow.start}
          onResume={sprintFlow.resume}
          onStudy={() => game.setPhase('study-select')}
          onGuide={() => game.setPhase('guide')}
          onAchievements={() => game.setPhase('achievements')}
          onHistory={() => game.setPhase('history')}
          onChallenge={challengeFlow.start}
          onDailyQuiz={() => game.setPhase('daily-quiz')}
          onReview={() => game.setPhase('review-select')}
        />
      )}

      {game.phase === 'story' && sprintFlow.currentStory && (
        <StoryScreen
          sprintNumber={game.sprint + 1}
          storyData={sprintFlow.currentStory}
          onComplete={sprintFlow.completeStory}
          onSkip={sprintFlow.completeStory}
        />
      )}

      {game.phase === 'sprint-start' && (
        <SprintStartScreen
          sprint={game.sprint}
          sprintCount={sprintCount}
          stats={game.stats}
          derived={game.derived}
          difficulty={game.difficulty}
          visible={fade.visible}
          onBegin={sprintFlow.beginSprint}
          onReadStory={sprintFlow.hasStory ? sprintFlow.readStory : undefined}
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
          timer={sprintFlow.time}
          timeLimit={sprintFlow.timeLimit}
          visible={fade.visible}
          emergencyMissDebt={computeDebtDelta(false, 'emergency', game.difficulty)}
          isRepaying={game.isRepaying}
          onAnswer={sprintFlow.answer}
          onNext={sprintFlow.next}
          quizIndex={game.quizIndex}
        />
      )}

      {game.phase === 'retro' && sprintFlow.retrospective && (
        <RetrospectiveScreen
          summary={sprintFlow.retrospective}
          log={game.log}
          stats={game.stats}
          sprint={game.sprint}
          visible={fade.visible}
          onNext={sprintFlow.leaveRetrospective}
          onSave={sprintFlow.saveAndQuit}
          sprintCount={sprintCount}
        />
      )}

      {game.phase === 'ending' && sprintFlow.currentEnding && (
        <StoryScreen
          sprintNumber={sprintCount}
          storyData={sprintFlow.currentEnding}
          onComplete={sprintFlow.completeEnding}
          onSkip={sprintFlow.skipEnding}
          headerLabel="Ending"
        />
      )}

      {game.phase === 'result' && (
        <ResultScreen
          derived={game.derived}
          stats={game.stats}
          log={game.log}
          onRetry={sprintFlow.retry}
          onReviewMistakes={() => studyFlow.startMistakeReview(game.incorrectQuestions)}
          onBackToTitle={sprintFlow.returnToTitle}
          tagStats={game.tagStats}
          incorrectQuestions={game.incorrectQuestions}
          sprintCount={sprintCount}
          difficulty={game.difficulty}
        />
      )}

      {game.phase === 'guide' && (
        <GuideScreen onBack={handleBackToTitle} />
      )}

      {game.phase === 'study-select' && (
        <StudySelectScreen
          onStart={studyFlow.start}
          onBack={handleBackToTitle}
        />
      )}

      {game.phase === 'review-select' && (
        <ReviewSelectScreen
          wrongCount={studyFlow.countWrong()}
          bookmarkCount={studyFlow.countBookmarks()}
          onSelectSource={studyFlow.startReview}
          onBack={handleBackToTitle}
        />
      )}

      {/* 復習モードは勉強会モードの画面を再利用する。終了後はタイトルへ戻る */}
      {(game.phase === 'study' || game.phase === 'review') && !study.finished && study.currentQuestion && (
        <StudyScreen
          question={study.currentQuestion}
          currentIndex={study.currentIndex}
          totalCount={study.questions.length}
          selectedAnswer={study.selectedAnswer}
          answered={study.answered}
          onAnswer={study.answer}
          onNext={study.next}
          onFinish={study.finish}
        />
      )}

      {(game.phase === 'study' || game.phase === 'review') && study.finished && (
        <StudyResultScreen
          tagStats={study.tagStats}
          incorrectQuestions={study.incorrectQuestions}
          totalCorrect={study.totalCorrect}
          totalAnswered={study.totalAnswered}
          onRetry={game.phase === 'review' ? studyFlow.retryReview : studyFlow.retry}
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
          timer={challengeFlow.time}
          onAnswer={challengeFlow.answer}
          onNext={challengeFlow.next}
        />
      )}

      {game.phase === 'daily-quiz' && (
        <DailyQuizScreen onBack={handleBackToTitle} />
      )}

      {game.phase === 'challenge-result' && (
        <ChallengeResultScreen
          correctCount={challenge.correctCount}
          maxCombo={challenge.maxCombo}
          onRetry={challengeFlow.restart}
          onBack={handleBackToTitle}
        />
      )}

      {/* 実績トースト */}
      <AchievementToast
        achievements={sprintFlow.newAchievements}
        onComplete={sprintFlow.clearNewAchievements}
      />
    </div>
  );
};

export default AgileQuizSugorokuPage;
