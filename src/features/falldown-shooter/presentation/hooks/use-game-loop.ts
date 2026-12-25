// ゲームループ管理フック

import { useRef } from 'react';
import type { Difficulty, GameStatus, PowerType } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import { CONFIG, SIMULTANEOUS_LINE_BONUS } from '../../domain/constants';
import { DIFFICULTIES } from '../../domain/difficulty';
import { gameAudio } from '../../infrastructure/audio';
import { blockDomain } from '../../domain/block';
import { gridDomain } from '../../domain/grid';
import { gameLogic } from '../../domain/game-logic';
import { stageDomain } from '../../domain/stage';
import { useInterval } from './use-interval';
import { saveScore } from '../../../../shared/storage/score-storage';

const { width: W, height: H } = CONFIG.grid;

export interface UseGameLoopParams {
  gameState: UseGameStateReturn;
  isPlaying: boolean;
  powers: { slow: boolean };
  soundEnabled: boolean;
  handlePowerUp: (type: PowerType, x: number, y: number) => void;
  setStatus: (status: GameStatus) => void;
  loadHighScore: () => void;
  difficulty: Difficulty;
  /** ライン消しの通知。実際に入る点は Math.round(baseScore * bonusMultiplier) */
  onLineClear?: (clearedLines: number, baseScore: number, bonusMultiplier: number) => void;
  comboMultiplier?: number;
}

export const useGameLoop = ({
  gameState,
  isPlaying,
  powers,
  soundEnabled,
  handlePowerUp,
  setStatus,
  loadHighScore,
  difficulty,
  onLineClear,
  comboMultiplier,
}: UseGameLoopParams): void => {
  const { spawnMultiplier, fallMultiplier, scoreMultiplier, powerUpChance } = DIFFICULTIES[difficulty];
  const comboMult = comboMultiplier ?? 1.0;
  const spawnTimeRef = useRef<number>(0);

  // タイマー（1秒ごとに time を加算）
  useInterval(
    () => gameState.updateState({ time: gameState.stateRef.current.time + 1 }),
    1000,
    isPlaying
  );

  // ブロックスポーン
  useInterval(
    () => {
      const state = gameState.stateRef.current;
      const now = Date.now();
      const spawnInterval = gameLogic.getSpawnInterval(state.time, state.stage, spawnMultiplier);

      if (now - spawnTimeRef.current > spawnInterval) {
        if (gameLogic.canSpawnBlock(state.blocks)) {
          gameState.updateState({
            blocks: [...state.blocks, blockDomain.create(Math.random, W, state.blocks, powerUpChance)],
          });
          spawnTimeRef.current = now;
        }
      }
    },
    100,
    isPlaying
  );

  // 弾の処理と衝突判定
  useInterval(
    () => {
      const state = gameState.stateRef.current;
      if (!state.bullets.length) return;

      const result = gameLogic.processBullets(
        Math.random,
        state.bullets,
        state.blocks,
        state.grid,
        W,
        H,
        handlePowerUp
      );

      if (result.hitCount > 0 && soundEnabled) gameAudio.hit();

      gameState.updateState({
        bullets: result.bullets,
        blocks: result.blocks,
        grid: result.grid,
        score: state.score + Math.round(result.score * scoreMultiplier),
      });

      result.pendingBombs.forEach(({ x, y }) => handlePowerUp('bomb', x, y));
    },
    CONFIG.timing.bullet.speed,
    isPlaying
  );

  // ブロック落下
  useInterval(
    () => {
      const state = gameState.stateRef.current;
      if (!state.blocks.length) return;

      const { falling, landing } = gameLogic.processBlockFalling(state.blocks, state.grid, H);

      if (!landing.length) {
        gameState.updateState({ blocks: falling });
        return;
      }

      if (soundEnabled) gameAudio.land();

      const gridWithLanded = blockDomain.placeOnGrid(landing, state.grid);
      const { grid: clearedGrid, cleared } = gridDomain.clearFullLines(gridWithLanded);

      const simultaneousBonus = SIMULTANEOUS_LINE_BONUS[cleared] ?? 1.0;
      const baseScore = cleared * CONFIG.score.line * state.stage * scoreMultiplier;
      const bonusMultiplier = simultaneousBonus * comboMult;

      if (cleared > 0) {
        if (soundEnabled) gameAudio.line();
        if (onLineClear) onLineClear(cleared, baseScore, bonusMultiplier);
      }

      const newLines = state.lines + cleared;
      const newPlayerY = gameLogic.calculatePlayerY(clearedGrid);
      const finalScore = state.score + Math.round(baseScore * bonusMultiplier);

      gameState.updateState({
        blocks: falling,
        grid: clearedGrid,
        playerY: newPlayerY,
        score: finalScore,
        lines: newLines,
      });

      if (newLines >= state.linesNeeded) {
        saveScore('falling-shooter', finalScore, difficulty)
          .then(() => loadHighScore())
          .catch(err => console.error(err));
        setStatus(stageDomain.isFinal(state.stage) ? 'ending' : 'clear');
        return;
      }

      if (gameLogic.isGameOver(clearedGrid)) {
        if (soundEnabled) gameAudio.over();
        saveScore('falling-shooter', finalScore, difficulty)
          .then(() => loadHighScore())
          .catch(err => console.error(err));
        setStatus('over');
      }
    },
    gameLogic.getFallSpeed(
      gameState.stateRef.current.time,
      gameState.stateRef.current.stage,
      powers.slow,
      fallMultiplier
    ),
    isPlaying
  );
};
