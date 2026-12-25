// パワーアップ管理フック

import { useState, useCallback, useMemo } from 'react';
import type { PowerType, PowerTimes, Powers, ExplosionData } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import { CONFIG, COUNTDOWN_TICK, EFFECT } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';
import { gameLogic } from '../../domain/game-logic';
import { scoringDomain } from '../../domain/scoring';
import { uid } from '../../domain/utils';
import { useInterval } from './use-interval';
import { useSafeTimeout } from './use-safe-timeout';

const { width: W, height: H } = CONFIG.grid;
const NO_POWER_TIMES: PowerTimes = { triple: 0, pierce: 0, slow: 0, downshot: 0 };

export interface UsePowerUpParams {
  gameState: UseGameStateReturn;
  isPlaying: boolean;
  soundEnabled: boolean;
  /** 難易度のスコア倍率 */
  scoreMultiplier: number;
  addCharge?: (points: number) => void;
  onBomb?: () => void;
}

export interface UsePowerUpReturn {
  powers: Powers;
  /** 残り時間（ms） */
  powerTimes: PowerTimes;
  /** すべてのパワーアップを切る */
  resetPowers: () => void;
  explosions: ExplosionData[];
  setExplosions: (e: React.SetStateAction<ExplosionData[]>) => void;
  handlePowerUp: (type: PowerType, x: number, y: number) => void;
}

export const usePowerUp = ({
  gameState,
  isPlaying,
  soundEnabled,
  scoreMultiplier,
  addCharge,
  onBomb,
}: UsePowerUpParams): UsePowerUpReturn => {
  const [powerTimes, setPowerTimes] = useState<PowerTimes>(NO_POWER_TIMES);
  const [explosions, setExplosions] = useState<ExplosionData[]>([]);
  const { setSafeTimeout } = useSafeTimeout();

  const powers = useMemo<Powers>(
    () => ({
      triple: powerTimes.triple > 0,
      pierce: powerTimes.pierce > 0,
      slow: powerTimes.slow > 0,
      downshot: powerTimes.downshot > 0,
    }),
    [powerTimes]
  );

  // 遊んでいる間だけ減らす。ポーズ中は残り時間が変わらない
  useInterval(
    () =>
      setPowerTimes(times => ({
        triple: Math.max(0, times.triple - COUNTDOWN_TICK),
        pierce: Math.max(0, times.pierce - COUNTDOWN_TICK),
        slow: Math.max(0, times.slow - COUNTDOWN_TICK),
        downshot: Math.max(0, times.downshot - COUNTDOWN_TICK),
      })),
    COUNTDOWN_TICK,
    isPlaying && Object.values(powers).some(Boolean)
  );

  const resetPowers = useCallback(() => setPowerTimes(NO_POWER_TIMES), []);

  const handlePowerUp = useCallback(
    (type: PowerType, x: number, y: number) => {
      if (type === 'bomb') {
        if (soundEnabled) gameAudio.bomb();
        if (onBomb) onBomb();
        const explosionId = uid(Math.random);
        setExplosions(e => [...e, { id: explosionId, x, y }]);
        // 爆発アニメーション終了後に配列から除去する（単調増加によるリーク防止）
        setSafeTimeout(() => {
          setExplosions(e => e.filter(ex => ex.id !== explosionId));
        }, EFFECT.explosion.duration);
        // アンマウント安全なタイマーで爆発処理を遅延実行
        setSafeTimeout(() => {
          const st = gameState.stateRef.current;
          const result = gameLogic.applyExplosion(Math.random, x, y, st.blocks, st.grid, W, H);
          gameState.updateState({
            blocks: result.blocks,
            grid: result.grid,
            ...scoringDomain.addCells(st, result.score, scoreMultiplier),
          });
          if (addCharge) addCharge(result.score * scoreMultiplier);
        }, 0);
      } else {
        if (soundEnabled) gameAudio.power();
        setPowerTimes(times => ({ ...times, [type]: CONFIG.powerUp.duration[type] }));
      }
    },
    [soundEnabled, gameState, scoreMultiplier, addCharge, onBomb, setSafeTimeout]
  );

  return {
    powers,
    powerTimes,
    resetPowers,
    explosions,
    setExplosions,
    handlePowerUp,
  };
};
