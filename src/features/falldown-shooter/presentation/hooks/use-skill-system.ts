// スキルシステム管理フック

import { useState, useCallback } from 'react';
import type { SkillType } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import type { SettleLines } from './use-line-settlement';
import type { UseSkillChargeReturn } from './use-skill-charge';
import { CONFIG } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';
import { gameLogic } from '../../domain/game-logic';
import { scoringDomain } from '../../domain/scoring';
import { useSafeTimeout } from './use-safe-timeout';

export interface UseSkillSystemParams {
  gameState: UseGameStateReturn;
  playerX: number;
  soundEnabled: boolean;
  charge: UseSkillChargeReturn;
  /** 難易度のスコア倍率 */
  scoreMultiplier: number;
  settleLines: SettleLines;
  onBlast?: () => void;
}

export interface UseSkillSystemReturn {
  activateSkill: (skill: SkillType) => void;
  laserX: number | null;
  setLaserX: (x: number | null) => void;
  showBlast: boolean;
  setShowBlast: (v: boolean) => void;
}

export const useSkillSystem = ({
  gameState,
  playerX,
  soundEnabled,
  charge,
  scoreMultiplier,
  settleLines,
  onBlast,
}: UseSkillSystemParams): UseSkillSystemReturn => {
  const { skillCharge, setSkillCharge, addCharge } = charge;
  const [laserX, setLaserX] = useState<number | null>(null);
  const [showBlast, setShowBlast] = useState<boolean>(false);
  const { setSafeTimeout } = useSafeTimeout();

  const activateSkill = useCallback(
    (skillType: SkillType) => {
      if (skillCharge < CONFIG.skill.maxCharge) return;

      const st = gameState.stateRef.current;
      // 消すラインが無いときは、ゲージを使わない
      const bottom = skillType === 'clear' ? gameLogic.applyClearBottom(st.grid) : null;
      if (bottom && !bottom.cleared) return;

      if (soundEnabled) gameAudio.skill();
      setSkillCharge(0);
      const awardCells = (points: number) => {
        addCharge(points * scoreMultiplier);
        return scoringDomain.addCells(st, points, scoreMultiplier);
      };

      switch (skillType) {
        case 'laser': {
          setLaserX(playerX);
          setSafeTimeout(() => setLaserX(null), 300);
          const result = gameLogic.applyLaserColumn(Math.random, playerX, st.blocks, st.grid);
          gameState.updateState({
            blocks: result.blocks,
            grid: result.grid,
            ...awardCells(result.score),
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
            ...awardCells(result.score),
          });
          break;
        }
        case 'clear': {
          if (bottom) settleLines(bottom.grid, 1);
          break;
        }
      }
    },
    [skillCharge, setSkillCharge, addCharge, playerX, soundEnabled, gameState, scoreMultiplier, settleLines, onBlast, setSafeTimeout]
  );

  return {
    activateSkill,
    laserX,
    setLaserX,
    showBlast,
    setShowBlast,
  };
};
