// パワーアップ管理フック

import { useState, useCallback, useRef } from 'react';
import type { PowerType, Powers, ExplosionData } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import { CONFIG, EFFECT } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';
import { gameLogic } from '../../domain/game-logic';
import { scoringDomain } from '../../domain/scoring';
import { uid } from '../../domain/utils';
import { useSafeTimeout } from './use-safe-timeout';

const { width: W, height: H } = CONFIG.grid;
const DEFAULT_POWERS: Powers = { triple: false, pierce: false, slow: false, downshot: false };

export interface UsePowerUpParams {
  gameState: UseGameStateReturn;
  soundEnabled: boolean;
  /** 難易度のスコア倍率 */
  scoreMultiplier: number;
  addCharge?: (points: number) => void;
  onBomb?: () => void;
}

export interface UsePowerUpReturn {
  powers: Powers;
  /** すべてのパワーアップを切り、効果時間のタイマーも取り消す */
  resetPowers: () => void;
  explosions: ExplosionData[];
  setExplosions: (e: React.SetStateAction<ExplosionData[]>) => void;
  handlePowerUp: (type: PowerType, x: number, y: number) => void;
  handlePowerExpire: (type: PowerType) => void;
}

export const usePowerUp = ({
  gameState,
  soundEnabled,
  scoreMultiplier,
  addCharge,
  onBomb,
}: UsePowerUpParams): UsePowerUpReturn => {
  const [powers, setPowers] = useState<Powers>(DEFAULT_POWERS);
  const [explosions, setExplosions] = useState<ExplosionData[]>([]);
  const { setSafeTimeout, clearSafeTimeout } = useSafeTimeout();
  // 種類ごとの終了タイマー。取り直しやステージ開始のときに古いものを取り消す
  const expireTimersRef = useRef<Map<PowerType, ReturnType<typeof setTimeout>>>(new Map());

  const resetPowers = useCallback(() => {
    expireTimersRef.current.forEach(clearSafeTimeout);
    expireTimersRef.current.clear();
    setPowers(DEFAULT_POWERS);
  }, [clearSafeTimeout]);

  const handlePowerExpire = useCallback((type: PowerType) => {
    setPowers(p => ({ ...p, [type]: false }));
  }, []);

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
        setPowers(p => ({ ...p, [type]: true }));
        const previousTimer = expireTimersRef.current.get(type);
        if (previousTimer !== undefined) clearSafeTimeout(previousTimer);
        expireTimersRef.current.set(
          type,
          setSafeTimeout(() => handlePowerExpire(type), CONFIG.powerUp.duration[type])
        );
      }
    },
    [soundEnabled, gameState, scoreMultiplier, addCharge, handlePowerExpire, onBomb, setSafeTimeout, clearSafeTimeout]
  );

  return {
    powers,
    resetPowers,
    explosions,
    setExplosions,
    handlePowerUp,
    handlePowerExpire,
  };
};
