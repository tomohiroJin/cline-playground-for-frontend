// スキルシステム管理フック

import { useState, useCallback, useEffect, useRef } from 'react';
import type { SkillType } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import { CONFIG } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';
import { gameLogic } from '../../domain/game-logic';
import { useSafeTimeout } from './use-safe-timeout';

export interface UseSkillSystemParams {
  gameState: UseGameStateReturn;
  playerX: number;
  isPlaying: boolean;
  soundEnabled: boolean;
  skillChargeMultiplier: number;
  /** 難易度のスコア倍率 */
  scoreMultiplier: number;
  onBlast?: () => void;
}

export interface UseSkillSystemReturn {
  skillCharge: number;
  setSkillCharge: (c: number | ((prev: number) => number)) => void;
  activateSkill: (skill: SkillType) => void;
  laserX: number | null;
  setLaserX: (x: number | null) => void;
  showBlast: boolean;
  setShowBlast: (v: boolean) => void;
}

export const useSkillSystem = ({
  gameState,
  playerX,
  isPlaying,
  soundEnabled,
  skillChargeMultiplier,
  scoreMultiplier,
  onBlast,
}: UseSkillSystemParams): UseSkillSystemReturn => {
  const [skillCharge, setSkillCharge] = useState<number>(0);
  const [laserX, setLaserX] = useState<number | null>(null);
  const [showBlast, setShowBlast] = useState<boolean>(false);
  const prevScoreRef = useRef<number>(0);
  const { setSafeTimeout } = useSafeTimeout();

  // スキルチャージエフェクト
  useEffect(() => {
    if (!isPlaying) return;
    const state = gameState.stateRef.current;
    const scoreDiff = state.score - prevScoreRef.current;
    if (scoreDiff > 0) {
      const chargeGain = (scoreDiff / CONFIG.skill.chargeRate) * 100 * skillChargeMultiplier;
      setSkillCharge(c => {
        const newCharge = Math.min(CONFIG.skill.maxCharge, c + chargeGain);
        if (c < 100 && newCharge >= 100 && soundEnabled) gameAudio.charge();
        return newCharge;
      });
    }
    prevScoreRef.current = state.score;
  }, [gameState.stateRef.current.score, isPlaying, soundEnabled, gameState.stateRef, skillChargeMultiplier]);

  const activateSkill = useCallback(
    (skillType: SkillType) => {
      if (skillCharge < CONFIG.skill.maxCharge) return;

      if (soundEnabled) gameAudio.skill();
      setSkillCharge(0);

      const st = gameState.stateRef.current;

      switch (skillType) {
        case 'laser': {
          setLaserX(playerX);
          setSafeTimeout(() => setLaserX(null), 300);
          const result = gameLogic.applyLaserColumn(Math.random, playerX, st.blocks, st.grid);
          gameState.updateState({
            blocks: result.blocks,
            grid: result.grid,
            score: st.score + Math.round(result.score * scoreMultiplier),
          });
          break;
        }
        case 'blast': {
          setShowBlast(true);
          setSafeTimeout(() => setShowBlast(false), 400);
          if (onBlast) onBlast();
          const result = gameLogic.applyBlastAll(st.blocks);
          gameState.updateState({
            blocks: result.blocks,
            score: st.score + Math.round(result.score * scoreMultiplier),
          });
          break;
        }
        case 'clear': {
          const result = gameLogic.applyClearBottom(st.grid);
          if (result.cleared) {
            const newPlayerY = gameLogic.calculatePlayerY(result.grid);
            gameState.updateState({
              grid: result.grid,
              score: st.score + Math.round(result.score * scoreMultiplier),
              playerY: newPlayerY,
            });
          }
          break;
        }
      }
    },
    [skillCharge, playerX, soundEnabled, gameState, scoreMultiplier, onBlast, setSafeTimeout]
  );

  return {
    skillCharge,
    setSkillCharge,
    activateSkill,
    laserX,
    setLaserX,
    showBlast,
    setShowBlast,
  };
};
