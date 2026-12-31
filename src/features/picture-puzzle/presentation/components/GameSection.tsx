import React, { useEffect, useRef } from 'react';
import { GameSection, Stage, StartButton } from '../PuzzlePage.styles';
import { PuzzlePiece, PuzzleScore } from '../../domain/types';
import { NextStep } from '../../domain/collection/next-step';
import { getArtworkTitle } from '../../domain/theme/find-artwork';
import PuzzleBoard from './PuzzleBoard';
import ResultScreen from './ResultScreen';
import { ArtFrame } from './ArtFrame';
import { HintSample } from './HintSample';
import { ChallengeMedal } from '../../domain/puzzle/services/challenge-evaluator';
import { useCompletionReveal } from '../hooks/use-completion-reveal';
import { useVideoPlayback } from '../hooks/use-video-playback';
import { extractImageName } from '../utils/extract-image-name';

/**
 * GameSectionコンポーネントのプロパティの型定義
 */
export type Position = {
  row: number;
  col: number;
};

export type GameSectionProps = {
  imageUrl: string | null;
  originalImageSize: { width: number; height: number } | null;
  pieces: PuzzlePiece[];
  division: number;
  elapsedTime: number;
  completed: boolean;
  hintModeEnabled: boolean;
  emptyPosition: Position;
  moveCount: number;
  correctRate: number;
  score: PuzzleScore | null;
  isBestScore: boolean;
  challengeMedal?: ChallengeMedal;
  handlePieceMove: (pieceId: number, row: number, col: number) => void;
  handleResetGame: () => void;
  toggleHintMode: () => void;
  handleEmptyPanelClick: () => void;
  handleEndGame: () => void;
  emptyPanelClicks: number;
  onCompletePuzzleForDebug: () => void;
  debugMode?: boolean;
  /** 盤面の上に出す、遊び方ごとの案内（本日の一枚・鑑定チャレンジ） */
  banner?: React.ReactNode;
  /** 完成したときに添えるひとこと */
  completionNote?: string;
  /** 完成の後に示す目標と、次の作品 */
  nextStep?: NextStep | null;
  /** 次の作品を始める */
  onStartNext?: () => void;
  /** 戻るボタンの行き先の名前 */
  exitLabel?: string;
};

/**
 * GameSection コンポーネント
 */
export const GameSectionComponent: React.FC<GameSectionProps> = ({
  imageUrl,
  originalImageSize,
  pieces,
  division,
  elapsedTime,
  completed,
  hintModeEnabled,
  emptyPosition,
  moveCount,
  correctRate,
  score,
  isBestScore,
  challengeMedal,
  handlePieceMove,
  handleResetGame,
  toggleHintMode,
  handleEmptyPanelClick,
  handleEndGame,
  emptyPanelClicks,
  onCompletePuzzleForDebug,
  debugMode,
  banner,
  completionNote,
  nextStep,
  onStartNext,
  exitLabel = '設定に戻る',
}) => {
  const { resultVisible, showResult } = useCompletionReveal(completed);
  const { videoPlaybackEnabled, videoUrl, disableVideoPlayback, getVideoUrlFromImage, setVideo } =
    useVideoPlayback();
  const artworkVideoUrl = imageUrl ? getVideoUrlFromImage(imageUrl) : null;
  const playingVideoUrl = completed && videoPlaybackEnabled ? videoUrl : null;

  // 結果のボタンが絵の下にある狭い画面でも、動き出した絵が見えるようにする
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // jsdom には scrollIntoView が無い
    if (playingVideoUrl) stageRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [playingVideoUrl]);

  if (!imageUrl || !originalImageSize) return <GameSection $hasBanner={Boolean(banner)} />;

  const title = getArtworkTitle(extractImageName(imageUrl));

  return (
    <GameSection $hasBanner={Boolean(banner)}>
      {banner}
      <Stage ref={stageRef}>
        <ArtFrame>
          <PuzzleBoard
            imageUrl={imageUrl}
            title={title}
            originalWidth={originalImageSize.width}
            originalHeight={originalImageSize.height}
            pieces={pieces}
            division={division}
            elapsedTime={elapsedTime}
            completed={completed}
            hintMode={hintModeEnabled}
            emptyPosition={emptyPosition}
            moveCount={moveCount}
            correctRate={correctRate}
            onPieceMove={handlePieceMove}
            onReset={handleResetGame}
            onToggleHint={toggleHintMode}
            onEmptyPanelClick={handleEmptyPanelClick}
            onSkipReveal={resultVisible ? undefined : showResult}
            videoUrl={playingVideoUrl}
            onCloseVideo={disableVideoPlayback}
          />
        </ArtFrame>
        {hintModeEnabled && !completed && <HintSample imageUrl={imageUrl} />}
        {resultVisible && score && (
          <ResultScreen
            imageAlt={title}
            division={division}
            score={score}
            isBestScore={isBestScore}
            onRetry={handleResetGame}
            onBackToSetup={handleEndGame}
            challengeMedal={challengeMedal}
            exitLabel={exitLabel}
            completionNote={completionNote}
            nextStep={nextStep ?? undefined}
            onStartNext={onStartNext}
            onPlayVideo={artworkVideoUrl ? () => setVideo(artworkVideoUrl) : undefined}
          />
        )}
      </Stage>
      {!completed && (
        <StartButton onClick={handleEndGame} style={{ marginTop: '0' }}>
          ゲームを終了して{exitLabel}
        </StartButton>
      )}
      {!completed && (debugMode || emptyPanelClicks >= 10) && (
        <StartButton
          onClick={onCompletePuzzleForDebug}
          style={{ marginTop: '10px', backgroundColor: '#ff9800' }}
        >
          テスト：パズルを完成させる
        </StartButton>
      )}
    </GameSection>
  );
};
