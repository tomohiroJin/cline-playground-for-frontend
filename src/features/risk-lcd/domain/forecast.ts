import type { GameState } from './types';
import { ROWS } from './game-config';
import { calcEffBf } from './scoring';

type ForecastState = Pick<GameState, 'curBf0' | 'bfAdj' | 'bfAdjLane' | 'bfAdjExtra' | 'curStgCfg'>;

/**
 * そのレーンで、予告が光り始める行（0 が一番上）
 *
 * 盤面・見出し・開始時の表示・結果画面は、必ずここから求める。別々に計算すると、
 * 修飾（霧）を足し忘れた表示が実際の予告とずれる。
 */
export function forecastRow(g: ForecastState, lane: number): number {
  return calcEffBf(g.curBf0, lane, g.bfAdj, g.bfAdjLane, g.bfAdjExtra, g.curStgCfg?._fogShift ?? 0);
}

/** そのレーンの予告の段数（光り始めてから判定までの行数） */
export function forecastSteps(g: ForecastState, lane: number): number {
  return ROWS - forecastRow(g, lane);
}
