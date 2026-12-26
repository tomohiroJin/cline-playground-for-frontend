/**
 * 通算の成績（純粋関数）
 *
 * 履歴は新しい10件しか残らないので、累計で数える実績のために別に持つ。
 */
import type { GameHistoryEntry, LifetimeTotals } from '../types';

/** 1回分の成績を足す */
export function addToLifetimeTotals(
  totals: LifetimeTotals,
  result: Pick<GameHistoryEntry, 'totalCorrect' | 'teamTypeId'>,
): LifetimeTotals {
  return {
    playCount: totals.playCount + 1,
    totalCorrect: totals.totalCorrect + result.totalCorrect,
    teamTypeIds: [...new Set([...totals.teamTypeIds, result.teamTypeId])],
  };
}

/** 履歴の合計（通算の成績をまだ持たない人の初期値） */
export function sumHistory(history: readonly GameHistoryEntry[]): LifetimeTotals {
  return history.reduce<LifetimeTotals>(addToLifetimeTotals, { playCount: 0, totalCorrect: 0, teamTypeIds: [] });
}
