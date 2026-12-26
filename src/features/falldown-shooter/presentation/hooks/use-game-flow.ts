// ゲームフロー管理フック

import { useCallback } from 'react';
import type { GameStatus, RunStats } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import { CONFIG } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';

const { width: W } = CONFIG.grid;

export interface UseGameFlowParams {
  gameState: UseGameStateReturn;
  status: GameStatus;
  setStatus: (status: GameStatus) => void;
  setPlayerX: (x: number | ((prev: number) => number)) => void;
  resetPowers: () => void;
  resetCombo: () => void;
  setExplosions: (e: React.SetStateAction<{ id: string; x: number; y: number }[]>) => void;
  setLaserX: (x: number | null) => void;
  setShowBlast: (v: boolean) => void;
  setSkillCharge: (c: number | ((prev: number) => number)) => void;
  setShowDemo: (v: boolean) => void;
  resetCooldown: () => void;
  soundEnabled: boolean;
  spawnTimeRef: React.MutableRefObject<number>;
  prevScoreRef: React.MutableRefObject<number>;
}

export interface UseGameFlowReturn {
  status: GameStatus;
  setStatus: (status: GameStatus) => void;
  startStage: (num: number, score?: number, stats?: RunStats) => void;
  goToTitle: () => void;
  resetGame: () => void;
  nextStage: () => void;
}

export const useGameFlow = ({
  gameState,
  status,
  setStatus,
  setPlayerX,
  resetPowers,
  resetCombo,
  setExplosions,
  setLaserX,
  setShowBlast,
  setSkillCharge,
  setShowDemo,
  resetCooldown,
  soundEnabled,
  spawnTimeRef,
  prevScoreRef,
}: UseGameFlowParams): UseGameFlowReturn => {
  const startStage = useCallback(
    (num: number, score: number = 0, stats?: RunStats) => {
      gameState.resetState(num, score, stats);
      prevScoreRef.current = score;
      setPlayerX(Math.floor(W / 2));
      resetCooldown();
      resetPowers();
      resetCombo();
      setExplosions([]);
      setLaserX(null);
      setShowBlast(false);
      spawnTimeRef.current = 0;
      setStatus('playing');
      setShowDemo(false);
    },
    [gameState, setPlayerX, resetPowers, resetCombo, setExplosions, setLaserX, setShowBlast, setShowDemo, resetCooldown, setStatus, spawnTimeRef, prevScoreRef]
  );

  const goToTitle = useCallback(() => {
    gameState.resetState(1, 0);
    prevScoreRef.current = 0;
    setPlayerX(Math.floor(W / 2));
    resetPowers();
    resetCombo();
    setExplosions([]);
    setSkillCharge(0);
    setStatus('idle');
  }, [gameState, setPlayerX, resetPowers, resetCombo, setExplosions, setSkillCharge, setStatus, prevScoreRef]);

  const resetGame = useCallback(() => {
    setSkillCharge(0);
    startStage(1, 0);
  }, [startStage, setSkillCharge]);

  const nextStage = useCallback(() => {
    const st = gameState.stateRef.current;
    if (soundEnabled) gameAudio.win();
    startStage(st.stage + 1, st.score, st.stats);
  }, [startStage, gameState, soundEnabled]);

  return {
    status,
    setStatus,
    startStage,
    goToTitle,
    resetGame,
    nextStage,
  };
};
