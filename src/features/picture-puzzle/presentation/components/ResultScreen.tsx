import React, { useEffect, useRef } from 'react';
import { PuzzleScore } from '../../domain/types';
import { NextStep } from '../../domain/collection/next-step';
import { formatElapsedTime } from '../utils/format-elapsed-time';
import { ShareButton } from '../../../../shared/components/ShareButton';
import { ChallengeMedal } from '../../domain/puzzle/services/challenge-evaluator';
import { MEDAL_TEXT } from '../utils/medal-text';
import {
  ResultPanel,
  ResultTitle,
  ResultList,
  ResultLabel,
  ResultValue,
  Appraisal,
  AppraisalLabel,
  AppraisalValue,
  Medal,
  BestScoreBadge,
  CompletionNote,
  NextGoal,
  NextButton,
  ResultButtons,
  ResultButton,
} from './ResultScreen.styles';

export interface ResultScreenProps {
  imageAlt: string;
  division: number;
  score: PuzzleScore;
  isBestScore: boolean;
  onRetry: () => void;
  onBackToSetup: () => void;
  challengeMedal?: ChallengeMedal;
  exitLabel?: string;
  /** 遊び方ごとに添えるひとこと */
  completionNote?: string;
  /** 次の目標と、次の作品 */
  nextStep?: NextStep;
  onStartNext?: () => void;
  /** 絵を動かす。動画の無い作品では省く */
  onPlayVideo?: () => void;
}

/** 結果。完成した絵を覆わないよう、額縁の横か下に並べる */
const ResultScreen: React.FC<ResultScreenProps> = ({
  imageAlt,
  division,
  score,
  isBestScore,
  onRetry,
  onBackToSetup,
  challengeMedal,
  exitLabel = '設定に戻る',
  completionNote,
  nextStep,
  onStartNext,
  onPlayVideo,
}) => {
  const shareText = `パズル「${imageAlt}」(${division}x${division}) をクリア！ スコア: ${score.totalScore.toLocaleString()} ランク: ${score.rank}`;

  // 絵の下に出る狭い画面でも、結果が出たことに気づけるようにする
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    // jsdom には scrollIntoView が無い
    panelRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, []);

  return (
    <ResultPanel ref={panelRef} data-testid="result-screen" aria-label="結果">
      <ResultTitle>作品を収蔵しました</ResultTitle>
      <Appraisal>
        <AppraisalLabel>鑑定評価</AppraisalLabel>
        <AppraisalValue>{score.rank}</AppraisalValue>
        {challengeMedal && (
          <>
            <AppraisalLabel>鑑定メダル</AppraisalLabel>
            <Medal $medal={challengeMedal}>{MEDAL_TEXT[challengeMedal]}</Medal>
          </>
        )}
      </Appraisal>
      {isBestScore && <BestScoreBadge>ベストスコア更新！</BestScoreBadge>}
      <ResultList>
        <ResultLabel>作品</ResultLabel>
        <ResultValue>{imageAlt}</ResultValue>
        <ResultLabel>難易度</ResultLabel>
        <ResultValue>{division}×{division}</ResultValue>
        <ResultLabel>時間</ResultLabel>
        <ResultValue>{formatElapsedTime(score.elapsedTime)} / 目安 {formatElapsedTime(score.standardSeconds)}</ResultValue>
        <ResultLabel>手数</ResultLabel>
        <ResultValue>{score.moveCount}手 / 目安 {score.standardMoves}手</ResultValue>
        <ResultLabel>スコア</ResultLabel>
        <ResultValue>{score.totalScore.toLocaleString()}</ResultValue>
      </ResultList>
      {completionNote && <CompletionNote>{completionNote}</CompletionNote>}
      {nextStep && <NextGoal data-testid="next-goal">{nextStep.goal}</NextGoal>}
      {nextStep?.artwork && onStartNext && (
        <NextButton onClick={onStartNext}>次の1枚「{nextStep.artwork.alt}」</NextButton>
      )}
      <ResultButtons>
        {onPlayVideo && <ResultButton onClick={onPlayVideo}>この絵を動かす</ResultButton>}
        <ResultButton onClick={onRetry}>もう一度</ResultButton>
        <ResultButton onClick={onBackToSetup}>{exitLabel}</ResultButton>
        <ShareButton text={shareText} hashtags={['PuzzleGame', 'GamePlatform']} />
      </ResultButtons>
    </ResultPanel>
  );
};

export default ResultScreen;
