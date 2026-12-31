// スキルシステム管理フック

import { useState, useCallback } from 'react';
import type { CellDrop, GameState, PowerType, SkillType } from '../../domain/types';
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
  /** パワーアップつきのマスに当たった通知 */
  onPowerUp: (type: PowerType, x: number, y: number) => void;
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
  onPowerUp,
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
      const awardCells = (points: number) => {
        addCharge(points * scoreMultiplier);
        return scoringDomain.addCells(st, points, scoreMultiplier);
      };
      const spendCharge = () => {
        if (soundEnabled) gameAudio.skill();
        setSkillCharge(0);
      };
      // 揃ったラインは消え、目標のライン数に数える
      const settleGrid = (grid: GameState['grid']) => {
        const landed = gridDomain.clearFullLines(grid);
        settleLines(landed.grid, landed.cleared);
      };

      // どのスキルも、効き目が無いときはゲージを使わない
      switch (skillType) {
        case 'laser': {
          const result = gameLogic.applyLaserColumn(playerX, st.blocks, st.grid);
          if (!result.drops.length) return;
          spendCharge();
          setLaserX(playerX);
          setSafeTimeout(() => setLaserX(null), 300);
          if (onDrop) onDrop(result.drops);
          gameState.updateState(awardCells(result.score));
          settleGrid(result.grid);
          break;
        }
        case 'blast': {
          const result = gameLogic.applyVolley(Math.random, st.blocks, st.grid, onPowerUp);
          if (!result.hitCount) return;
          spendCharge();
          setShowBlast(true);
          setSafeTimeout(() => setShowBlast(false), 400);
          if (onBlast) onBlast();
          if (onDrop) onDrop(result.drops);
          gameState.updateState({
            blocks: result.blocks,
            ...awardCells(result.score),
            stats: { ...st.stats, shotCells: st.stats.shotCells + result.drops.length },
          });
          settleGrid(result.grid);
          break;
        }
        case 'clear': {
          const result = gameLogic.applyClearBottom(st.grid);
          if (!result.cleared) return;
          spendCharge();
          // 1ライン分になるときはラインの点、ならないときは消したマスの点だけを足す
          if (!result.countsAsLine) {
            if (onSweep) onSweep();
            gameState.updateState(awardCells(result.score));
          }
          settleLines(result.grid, result.countsAsLine ? 1 : 0);
          break;
        }
      }
    },
    [skillCharge, setSkillCharge, addCharge, playerX, soundEnabled, gameState, scoreMultiplier, settleLines, onPowerUp, onBlast, onDrop, onSweep, setSafeTimeout]
  );

  return {
    activateSkill,
    laserX,
    setLaserX,
    showBlast,
    setShowBlast,
  };
};
