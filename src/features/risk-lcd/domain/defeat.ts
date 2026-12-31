import type { DefeatRecord, GameState } from './types';
import { LANES } from './game-config';
import { forecastSteps } from './forecast';
import { shelterUsesLeft } from './shelter';

/** 倒れた瞬間の盤面を、結果画面のために書き留める */
export function recordDefeat(g: GameState, obstacles: readonly number[]): DefeatRecord {
  return {
    lane: g.lane,
    lanes: LANES.map(l => ({
      mult: g.st.mu[l],
      forecast: forecastSteps(g, l),
      shelterLeft: shelterUsesLeft(g, l),
      fell: obstacles.includes(l),
    })),
  };
}
