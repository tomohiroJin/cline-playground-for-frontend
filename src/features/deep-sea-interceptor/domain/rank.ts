// ============================================================================
// Deep Sea Interceptor - 結果のランク
// ============================================================================

import type { Difficulty } from './types';

/** ランク判定（純粋関数） */
export function calculateRank(score: number, lives: number, difficulty: Difficulty): string {
  const diffMultiplier = difficulty === 'cadet' ? 2.0 : difficulty === 'abyss' ? 0.5 : 1.0;
  const adjustedScore = score / diffMultiplier;

  if (adjustedScore >= 40000 && lives > 0) return 'S';
  if (adjustedScore >= 25000) return 'A';
  if (adjustedScore >= 15000) return 'B';
  if (adjustedScore >= 5000) return 'C';
  return 'D';
}
