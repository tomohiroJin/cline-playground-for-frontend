/**
 * 結果画面コンポーネント（親コンポーネント）
 * GradeDisplay, ResultHeadline, StatsPanel, ResultActions を組み合わせる
 */
import React, { useState, useMemo, useCallback } from 'react';
import { isOnControl, useKeys } from '../../../hooks';
import type { ClassifyStats, Difficulty, DerivedStats, GameStats, SprintSummary, TagStats, AnswerResultWithDetail } from '../../../../domain/types';
import { getScoringCorrectRate } from '../../../../domain/game';
import {
  calculateGradeWithDifficulty,
  calculateTotalScore,
  getNextGoal,
  getReleaseOutcome,
} from '../../../../domain/scoring';
import { classifyTeamType } from '../../../../domain/team';
import { ParticleEffect } from '../../ParticleEffect';
import {
  PageWrapper,
  ScrollablePanel,
  Scanlines,
} from '../../../styles';
import { GradeDisplay } from './GradeDisplay';
import { ResultHeadline } from './ResultHeadline';
import { StatsPanel } from './StatsPanel';
import { ResultActions } from './ResultActions';

interface ResultScreenProps {
  /** 派生統計 */
  derived: DerivedStats;
  /** ゲーム統計 */
  stats: GameStats;
  /** スプリントログ */
  log: SprintSummary[];
  /** 同じ設定でもう一度始める */
  onRetry: () => void;
  /** 今回間違えた問題だけを復習する */
  onReviewMistakes: () => void;
  onBackToTitle: () => void;
  /** ジャンル別統計 */
  tagStats?: TagStats;
  /** 不正解問題リスト */
  incorrectQuestions?: AnswerResultWithDetail[];
  /** スプリント数 */
  sprintCount?: number;
  /** 難易度（評価のボーナスに使う） */
  difficulty?: Difficulty;
}

/**
 * 結果画面
 */
export const ResultScreen: React.FC<ResultScreenProps> = ({
  derived,
  stats,
  log,
  onRetry,
  onReviewMistakes,
  onBackToTitle,
  tagStats,
  incorrectQuestions,
  sprintCount,
  difficulty = 'normal',
}) => {
  const [isSequenceComplete, setIsSequenceComplete] = useState(false);

  // 評価には、返済したスプリントの分を割り引いた正答率を使う
  const { grade, score } = useMemo(() => {
    const args = [getScoringCorrectRate(stats), derived.stability, derived.averageSpeed, difficulty] as const;
    return { grade: calculateGradeWithDifficulty(...args), score: calculateTotalScore(...args) };
  }, [derived, stats, difficulty]);

  const { teamType, nextGoal } = useMemo(() => {
    const team: ClassifyStats = {
      stab: derived.stability,
      debt: stats.debt,
      emSuc: stats.emergencySuccess,
      sc: derived.sprintCorrectRates,
      tp: derived.correctRate,
      spd: derived.averageSpeed,
    };
    return {
      teamType: classifyTeamType(team),
      nextGoal: getNextGoal({
        score,
        team,
        sprintCount: log.length,
        totalCorrect: stats.totalCorrect,
        totalQuestions: stats.totalQuestions,
        difficulty,
      }),
    };
  }, [derived, stats, score, log.length, difficulty]);

  const handleSequenceComplete = useCallback(() => {
    setIsSequenceComplete(true);
  }, []);

  useKeys((e) => {
    if ((e.key === 'Enter' || e.key === ' ') && isSequenceComplete && !isOnControl(e)) onRetry();
  });

  return (
    <PageWrapper>
      <ParticleEffect count={30} />
      <Scanlines />

      <GradeDisplay
        grade={grade}
        outcome={getReleaseOutcome(grade.grade)}
        onSequenceComplete={handleSequenceComplete}
      />

      <ScrollablePanel $fadeIn={false} style={{
        maxWidth: 580,
        opacity: isSequenceComplete ? 1 : 0,
        transition: 'opacity 0.5s ease',
      }}>
        <ResultHeadline
          teamType={teamType}
          nextGoal={nextGoal}
          mistakeCount={incorrectQuestions?.length ?? 0}
          onRetry={onRetry}
          onReviewMistakes={onReviewMistakes}
          onBackToTitle={onBackToTitle}
        />

        <StatsPanel
          teamType={teamType}
          derived={derived}
          stats={stats}
          log={log}
          tagStats={tagStats}
          incorrectQuestions={incorrectQuestions}
          sprintCount={sprintCount}
        />

        <ResultActions
          teamType={teamType}
          derived={derived}
          stats={stats}
          onRetry={onRetry}
        />
      </ScrollablePanel>
    </PageWrapper>
  );
};
