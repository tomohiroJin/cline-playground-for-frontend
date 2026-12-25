// ゲーム操作管理フック

import { useState, useCallback, useRef } from 'react';
import type { BulletData, Powers } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import { CONFIG } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';
import { bulletDomain } from '../../domain/bullet';
import { clamp } from '../../../../shared/utils/math-utils';
import { useSafeTimeout } from './use-safe-timeout';

const { width: W } = CONFIG.grid;

export interface UseGameControlsParams {
  gameState: UseGameStateReturn;
  powers: Powers;
  soundEnabled: boolean;
}

export interface UseGameControlsReturn {
  playerX: number;
  setPlayerX: (x: number | ((prev: number) => number)) => void;
  /** 次の弾をすぐ撃てる状態に戻す */
  resetCooldown: () => void;
  moveLeft: () => void;
  moveRight: () => void;
  fire: () => void;
}

export const useGameControls = ({
  gameState,
  powers,
  soundEnabled,
}: UseGameControlsParams): UseGameControlsReturn => {
  const [playerX, setPlayerX] = useState<number>(Math.floor(W / 2));
  // 連射の間隔が再描画に左右されないよう、state ではなく ref で持つ
  const canFireRef = useRef(true);
  const { setSafeTimeout } = useSafeTimeout();

  const moveLeft = useCallback(() => setPlayerX(x => clamp(x - 1, 0, W - 1)), []);
  const moveRight = useCallback(() => setPlayerX(x => clamp(x + 1, 0, W - 1)), []);

  const resetCooldown = useCallback(() => {
    canFireRef.current = true;
  }, []);

  const fire = useCallback(() => {
    if (!canFireRef.current) return;
    if (soundEnabled) gameAudio.shoot();
    const y = gameState.stateRef.current.playerY - 1;

    let newBullets: BulletData[];
    if (powers.triple && powers.downshot) {
      newBullets = bulletDomain.createSpreadWithDownshot(Math.random, playerX, y, powers.pierce);
    } else if (powers.triple) {
      newBullets = bulletDomain.createSpread(Math.random, playerX, y, powers.pierce);
    } else if (powers.downshot) {
      newBullets = bulletDomain.createWithDownshot(Math.random, playerX, y, powers.pierce);
    } else {
      newBullets = [bulletDomain.create(Math.random, playerX, y, 0, -1, powers.pierce)];
    }

    gameState.updateState({
      bullets: [...gameState.stateRef.current.bullets, ...newBullets],
    });
    canFireRef.current = false;
    setSafeTimeout(resetCooldown, CONFIG.timing.bullet.cooldown);
  }, [playerX, powers, soundEnabled, gameState, setSafeTimeout, resetCooldown]);

  return {
    playerX,
    setPlayerX,
    resetCooldown,
    moveLeft,
    moveRight,
    fire,
  };
};
