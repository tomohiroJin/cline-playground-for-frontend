// スキルゲージ管理フック

import { useState, useCallback } from 'react';
import { CONFIG } from '../../domain/constants';
import { gameAudio } from '../../infrastructure/audio';

export interface UseSkillChargeReturn {
  skillCharge: number;
  setSkillCharge: (c: number | ((prev: number) => number)) => void;
  /** 得点に応じてゲージを溜める。コンボ・ステージの倍率や得点の上限は反映しない */
  addCharge: (points: number) => void;
}

export const useSkillCharge = (
  skillChargeMultiplier: number,
  soundEnabled: boolean
): UseSkillChargeReturn => {
  const [skillCharge, setSkillCharge] = useState<number>(0);

  const addCharge = useCallback(
    (points: number) => {
      if (points <= 0) return;
      const gain = (points / CONFIG.skill.chargeRate) * 100 * skillChargeMultiplier;
      setSkillCharge(c => {
        const next = Math.min(CONFIG.skill.maxCharge, c + gain);
        if (c < CONFIG.skill.maxCharge && next >= CONFIG.skill.maxCharge && soundEnabled) gameAudio.charge();
        return next;
      });
    },
    [skillChargeMultiplier, soundEnabled]
  );

  return { skillCharge, setSkillCharge, addCharge };
};
