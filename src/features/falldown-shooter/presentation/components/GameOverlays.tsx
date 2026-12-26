// ゲームオーバーレイ管理コンポーネント

import React from 'react';
import type { GameStatus, Difficulty, RunStats } from '../../domain/types';
import {
  StartScreen,
  ClearScreen,
  GameOverScreen,
  EndingScreen,
} from './Overlays';
import { PauseOverlay } from './PauseOverlay';

interface GameOverlaysProps {
  status: GameStatus;
  stage: number;
  score: number;
  stats: RunStats;
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onStart: () => void;
  onResume: () => void;
  onTitle: () => void;
  onNext: () => void;
  onRanking: () => void;
}

/** ステータスに応じたオーバーレイを描画する */
export const GameOverlays: React.FC<GameOverlaysProps> = ({
  status,
  stage,
  score,
  stats,
  difficulty,
  onDifficultyChange,
  onStart,
  onResume,
  onTitle,
  onNext,
  onRanking,
}) => (
  <>
    {status === 'idle' && (
      <StartScreen
        onStart={onStart}
        difficulty={difficulty}
        onDifficultyChange={onDifficultyChange}
        onRanking={onRanking}
      />
    )}
    {status === 'paused' && <PauseOverlay onResume={onResume} onTitle={onTitle} />}
    {status === 'clear' && <ClearScreen stage={stage} onNext={onNext} onTitle={onTitle} />}
    {status === 'over' && (
      <GameOverScreen
        score={score}
        stage={stage}
        stats={stats}
        onRetry={onStart}
        onTitle={onTitle}
        onRanking={onRanking}
      />
    )}
    {status === 'ending' && (
      <EndingScreen
        score={score}
        stage={stage}
        stats={stats}
        onEndless={onNext}
        onRetry={onStart}
        onTitle={onTitle}
        onRanking={onRanking}
      />
    )}
  </>
);
