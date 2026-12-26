// ゲームループ管理フック

import { useRef } from 'react';
import type { CellDrop, Difficulty, PowerType } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import type { SettleLines } from './use-line-settlement';
import { CONFIG } from '../../domain/constants';
import { DIFFICULTIES } from '../../domain/difficulty';
import { gameAudio } from '../../infrastructure/audio';
import { blockDomain } from '../../domain/block';
import { gridDomain } from '../../domain/grid';
import { gameLogic } from '../../domain/game-logic';
import { stageDomain } from '../../domain/stage';
import { scoringDomain } from '../../domain/scoring';
import { useInterval } from './use-interval';

const { width: W, height: H } = CONFIG.grid;

export interface UseGameLoopParams {
  gameState: UseGameStateReturn;
  isPlaying: boolean;
  powers: { slow: boolean };
  soundEnabled: boolean;
  handlePowerUp: (type: PowerType, x: number, y: number) => void;
  difficulty: Difficulty;
  settleLines: SettleLines;
  addCharge: (points: number) => void;
  /** 弾がマスに当たった通知 */
  onHit?: (hitCount: number) => void;
  /** マスを撃ち落とした通知 */
  onDrop?: (drops: CellDrop[]) => void;
}

export const useGameLoop = ({
  gameState,
  isPlaying,
  powers,
  soundEnabled,
  handlePowerUp,
  difficulty,
  settleLines,
  addCharge,
  onHit,
  onDrop,
}: UseGameLoopParams): void => {
  const { spawnMultiplier, fallMultiplier, scoreMultiplier, powerUpChance } = DIFFICULTIES[difficulty];
  const spawnTimeRef = useRef<number>(0);

  // タイマー（1秒ごとに time を加算）
  useInterval(
    () => {
      const { time, stats } = gameState.stateRef.current;
      gameState.updateState({ time: time + 1, stats: { ...stats, seconds: stats.seconds + 1 } });
    },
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
            blocks: [...state.blocks, blockDomain.create(Math.random, W, state.blocks, powerUpChance, stageDomain.getRule(state.stage).hardChance)],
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

      if (result.hitCount > 0) {
        if (soundEnabled) gameAudio.hit();
        if (onHit) onHit(result.hitCount);
        addCharge(result.score * scoreMultiplier);
      }

      gameState.updateState({
        bullets: result.bullets,
        blocks: result.blocks,
        grid: result.grid,
        ...scoringDomain.addCells(state, result.score, scoreMultiplier),
      });

      // 撃ち落としたマスは低い列へ積もり、そこでラインが揃うこともある
      if (result.knocked.length) {
        const { grid, drops } = gameLogic.dropCells(result.knocked, result.blocks, result.grid);
        if (onDrop) onDrop(drops);
        const { stats } = state;
        gameState.updateState({ stats: { ...stats, shotCells: stats.shotCells + result.knocked.length } });
        const landed = gridDomain.clearFullLines(grid);
        settleLines(landed.grid, landed.cleared);
      }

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

      const landed = gridDomain.clearFullLines(blockDomain.placeOnGrid(landing, state.grid));
      gameState.updateState({ blocks: falling });
      settleLines(landed.grid, landed.cleared);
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
