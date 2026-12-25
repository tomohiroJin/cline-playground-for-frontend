// コンボシステムフック

import { useState, useCallback, useRef } from 'react';
import { getComboMultiplier } from '../../domain/combo';
import { COMBO_CONFIG, COUNTDOWN_TICK } from '../../domain/constants';
import type { ComboState } from '../../domain/types';
import { useInterval } from './use-interval';

/** コンボカウントから表示テキストを生成する */
const getDisplayText = (count: number): string => {
  if (count < 2) return '';
  if (count >= 10) return 'MAX COMBO!!!!!';
  const exclamations = '!'.repeat(Math.min(count - 1, 4));
  return `${count} COMBO${exclamations}`;
};

/** コンボの初期状態 */
const INITIAL_STATE: ComboState = {
  count: 0,
  multiplier: 1.0,
  isActive: false,
  skillBonus: 0,
  displayText: '',
};

interface ComboHitResult {
  count: number;
  skillBonus: number;
}

interface UseComboSystemReturn {
  comboState: ComboState;
  registerHit: () => ComboHitResult;
  resetCombo: () => void;
}

/** コンボシステムを管理するフック */
export const useComboSystem = (isPlaying = true): UseComboSystemReturn => {
  const [comboState, setComboState] = useState<ComboState>(INITIAL_STATE);
  const countRef = useRef(0);
  // 次の命中を待つ残り時間
  const remainingRef = useRef(0);

  const resetCombo = useCallback(() => {
    countRef.current = 0;
    remainingRef.current = 0;
    setComboState(INITIAL_STATE);
  }, []);

  // 遊んでいる間だけ減らす。ポーズ中はコンボが切れない
  useInterval(
    () => {
      remainingRef.current -= COUNTDOWN_TICK;
      if (remainingRef.current <= 0) resetCombo();
    },
    COUNTDOWN_TICK,
    isPlaying && comboState.isActive
  );

  const registerHit = useCallback((): ComboHitResult => {
    remainingRef.current = COMBO_CONFIG.windowMs;

    // refで同期的にカウントを管理
    countRef.current += 1;
    const newCount = countRef.current;
    const multiplier = getComboMultiplier(newCount);
    const displayText = getDisplayText(newCount);

    // 5コンボごとにスキルゲージボーナス
    const skillBonus = (newCount > 0 && newCount % COMBO_CONFIG.skillBonusInterval === 0)
      ? COMBO_CONFIG.skillBonusAmount
      : 0;

    setComboState({
      count: newCount,
      multiplier,
      isActive: true,
      skillBonus,
      displayText,
    });

    return { count: newCount, skillBonus };
  }, []);

  return { comboState, registerHit, resetCombo };
};
