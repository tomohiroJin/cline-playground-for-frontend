import React from 'react';
import { PuzzleScore } from '../../domain/types';
import { formatElapsedTime } from '../utils/format-elapsed-time';
import { ShareButton } from '../../../../shared/components/ShareButton';
import { ChallengeMedal } from '../../domain/puzzle/services/challenge-evaluator';
import { MEDAL_TEXT } from '../utils/medal-text';
import {
  ResultOverlay,
  ResultTitle,
  ResultList,
  ResultLabel,
  ResultValue,
  RankLabel,
  MedalLabel,
  Medal,
  BestScoreBadge,
  ResultButtons,
  ResultButton,
  WideOnly,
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
}

const ResultScreen: React.FC<ResultScreenProps> = ({
  imageAlt,
  division,
  score,
  isBestScore,
  onRetry,
  onBackToSetup,
  challengeMedal,
  exitLabel = '設定に戻る',
}) => {
  const shareText = `パズル「${imageAlt}」(${division}x${division}) をクリア！ スコア: ${score.totalScore.toLocaleString()} ランク: ${score.rank}`;

  return (
    <ResultOverlay data-testid="result-screen">
      <ResultTitle>作品を収蔵しました</ResultTitle>
      <ResultList>
        <ResultLabel>📷</ResultLabel>
        <ResultValue>{imageAlt}</ResultValue>
        <ResultLabel>🧩</ResultLabel>
        <ResultValue>{division}×{division}</ResultValue>
        <ResultLabel>⏱</ResultLabel>
        <ResultValue>{formatElapsedTime(score.elapsedTime)} / 目安 {formatElapsedTime(score.standardSeconds)}</ResultValue>
        <ResultLabel>👣</ResultLabel>
        <ResultValue>{score.moveCount}手 / 目安 {score.standardMoves}手</ResultValue>
        <ResultLabel>📊</ResultLabel>
        <ResultValue>{score.totalScore.toLocaleString()}</ResultValue>
      </ResultList>
      <RankLabel>鑑定評価</RankLabel>
      <ResultList>
        <ResultLabel>⭐</ResultLabel>
        <ResultValue>{score.rank}</ResultValue>
      </ResultList>
      {challengeMedal && (
        <>
          <MedalLabel>鑑定メダル</MedalLabel>
          <Medal $medal={challengeMedal}>{MEDAL_TEXT[challengeMedal]}</Medal>
        </>
      )}
      {isBestScore && <BestScoreBadge>ベストスコア更新！</BestScoreBadge>}
      <ResultButtons>
        <WideOnly>
          <ShareButton text={shareText} hashtags={['PuzzleGame', 'GamePlatform']} />
        </WideOnly>
        <ResultButton onClick={onRetry}>もう一度</ResultButton>
        <ResultButton $variant="secondary" onClick={onBackToSetup}>{exitLabel}</ResultButton>
      </ResultButtons>
    </ResultOverlay>
  );
};

export default ResultScreen;
