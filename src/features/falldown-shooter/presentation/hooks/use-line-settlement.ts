// ライン成立の後始末フック（得点・音・保存・ステージの行方）

import { useCallback, useRef } from 'react';
import type { Difficulty, GameState, GameStatus } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import { CONFIG } from '../../domain/constants';
import { DIFFICULTIES } from '../../domain/difficulty';
import { scoringDomain } from '../../domain/scoring';
import { gameAudio } from '../../infrastructure/audio';
import { saveScore } from '../../../../shared/storage/score-storage';

export interface UseLineSettlementParams {
  gameState: UseGameStateReturn;
  soundEnabled: boolean;
  difficulty: Difficulty;
  comboMultiplier: number;
  setStatus: (status: GameStatus) => void;
  loadHighScore: () => void;
  addCharge: (points: number) => void;
  /** ライン消しの通知。実際に入る点は Math.round(baseScore * bonusMultiplier) */
  onLineClear?: (clearedLines: number, baseScore: number, bonusMultiplier: number) => void;
}

/** ラインを消した後の盤面と、消えた本数を渡す */
export type SettleLines = (grid: (string | null)[][], cleared: number) => void;

export const useLineSettlement = ({
  gameState,
  soundEnabled,
  difficulty,
  comboMultiplier,
  setStatus,
  loadHighScore,
  addCharge,
  onLineClear,
}: UseLineSettlementParams): SettleLines => {
  // 終わったステージの状態。再描画の前に次の着地が来ても、二重に保存しない
  const finishedRef = useRef<GameState | null>(null);

  return useCallback(
    (grid, cleared) => {
      const state = gameState.stateRef.current;
      if (finishedRef.current === state) return;

      const { scoreMultiplier } = DIFFICULTIES[difficulty];
      const { changes, baseScore, bonusMultiplier, outcome } = scoringDomain.settleLines(
        state,
        grid,
        cleared,
        scoreMultiplier,
        comboMultiplier
      );
      gameState.updateState(changes);

      if (cleared > 0) {
        if (soundEnabled) gameAudio.line();
        addCharge(cleared * CONFIG.score.line * scoreMultiplier);
        if (onLineClear) onLineClear(cleared, baseScore, bonusMultiplier);
      }

      if (outcome === 'playing') return;
      finishedRef.current = state;
      if (outcome === 'over' && soundEnabled) gameAudio.over();
      saveScore('falling-shooter', changes.score, difficulty)
        .then(() => loadHighScore())
        .catch(err => console.error(err));
      setStatus(outcome);
    },
    [gameState, soundEnabled, difficulty, comboMultiplier, setStatus, loadHighScore, addCharge, onLineClear]
  );
};
