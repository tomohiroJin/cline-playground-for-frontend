// 落ち物シューティング コンボ倍率

import { COMBO_CONFIG } from './constants';

/** コンボ数から、ライン得点に掛かる倍率を求める */
export const getComboMultiplier = (count: number): number =>
  COMBO_CONFIG.multiplierTable.reduce(
    (multiplier, entry) => (count >= entry.minCombo ? entry.multiplier : multiplier),
    1.0
  );
