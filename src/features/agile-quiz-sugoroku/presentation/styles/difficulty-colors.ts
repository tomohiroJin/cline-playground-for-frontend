/**
 * 難易度ごとの表示色
 */
import { COLORS } from '../../domain/constants';
import type { Difficulty } from '../../domain/types';

export const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  easy: COLORS.green,
  normal: COLORS.accent,
  hard: COLORS.orange,
  extreme: COLORS.red,
};
