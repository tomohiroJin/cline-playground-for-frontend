// スキルシステム管理フック

import { useState, useCallback } from 'react';
import type { CellDrop, SkillType } from '../../domain/types';
import type { UseGameStateReturn } from './use-game-state';
import type { SettleLines } from './use-line-settlement';
import type { UseSkillChargeReturn } from './use-skill-charge';
import { CONFIG } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';
import { gameLogic } from '../../domain/game-logic';
import { gridDomain } from '../../domain/grid';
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
  /** マスを撃ち落とした通知 */
  onDrop?: (drops: CellDrop[]) => void;
  /** 最下段を消した通知 */
  onSweep?: () => void;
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
  onDrop,
  onSweep,
}: UseSkillSystemParams): UseSkillSystemReturn => {
  const { skillCharge, setSkillCharge, addCharge } = charge;
  const [laserX, setLaserX] = useState<number | null>(null);
  const [showBlast, setShowBlast] = useState<boolean>(false);
  const { setSafeTimeout } = useSafeTimeout();

  const activateSkill = useCallback(
    (skillType: SkillType) => {
      if (skillCharge < CONFIG.skill.maxCharge) return;

      const st = gameState.stateRef.current;
      // 消すマスが無いときは、ゲージを使わない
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
          const result = gameLogic.applyBlastAll(st.blocks, st.grid);
          if (onDrop) onDrop(result.drops);
          gameState.updateState({
            blocks: result.blocks,
            ...awardCells(result.score),
            stats: { ...st.stats, shotCells: st.stats.shotCells + result.drops.length },
          });
          const landed = gridDomain.clearFullLines(result.grid);
          settleLines(landed.grid, landed.cleared);
          break;
        }
        case 'clear': {
          if (!bottom) break;
          if (onSweep) onSweep();
          gameState.updateState(awardCells(bottom.score));
          // 目標のライン数には数えない。盤面と自機の高さだけを直す
          settleLines(bottom.grid, 0);
          break;
        }
      }
    },
    [skillCharge, setSkillCharge, addCharge, playerX, soundEnabled, gameState, scoreMultiplier, settleLines, onBlast, onDrop, onSweep, setSafeTimeout]
  );

  return {
    activateSkill,
    laserX,
    setLaserX,
    showBlast,
    setShowBlast,
  };
};
