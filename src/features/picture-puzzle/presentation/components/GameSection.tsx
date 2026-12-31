import React from 'react';
import {
  GameSection,
  Stage,
  StartButton,
} from '../PuzzlePage.styles';
import { PuzzlePiece, PuzzleScore } from '../../domain/types';
import PuzzleBoard from './PuzzleBoard';
import { ArtFrame } from './ArtFrame';
import { HintSample } from './HintSample';
import { ShareButton } from '../../../../shared/components/ShareButton';
import { ChallengeMedal } from '../../domain/puzzle/services/challenge-evaluator';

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
  exitLabel = '設定に戻る',
}) => (
  <GameSection $hasBanner={Boolean(banner)}>
    {imageUrl && originalImageSize && (
      <>
        {banner}
        <Stage>
        <ArtFrame>
          <PuzzleBoard
            imageUrl={imageUrl}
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
            score={score}
            isBestScore={isBestScore}
            challengeMedal={challengeMedal}
            onPieceMove={handlePieceMove}
            onReset={handleResetGame}
            onToggleHint={toggleHintMode}
            onEmptyPanelClick={handleEmptyPanelClick}
            onEndGame={handleEndGame}
            exitLabel={exitLabel}
          />
        </ArtFrame>
        {hintModeEnabled && !completed && <HintSample imageUrl={imageUrl} />}
        </Stage>
        <>
          {completed && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
                margin: '10px 0',
              }}
            >
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>パズルが完成しました！</div>
              {completionNote && <div>{completionNote}</div>}
              <ShareButton
                text={
                  score
                    ? `パズル（${division}x${division}）をクリア！ スコア: ${score.totalScore.toLocaleString()} ランク: ${score.rank} タイム: ${score.elapsedTime}秒`
                    : `パズル（${division}x${division}）をクリアしました！ タイム: ${elapsedTime}秒`
                }
                hashtags={['PuzzleGame', 'GamePlatform']}
              />
            </div>
          )}
          <StartButton onClick={handleEndGame} style={{ marginTop: completed ? '10px' : '0' }}>
            {completed ? exitLabel : `ゲームを終了して${exitLabel}`}
          </StartButton>
          {!completed && (debugMode || emptyPanelClicks >= 10) && (
            <StartButton
              onClick={onCompletePuzzleForDebug}
              style={{ marginTop: '10px', backgroundColor: '#ff9800' }}
            >
              テスト：パズルを完成させる
            </StartButton>
          )}
        </>
      </>
    )}
  </GameSection>
);
