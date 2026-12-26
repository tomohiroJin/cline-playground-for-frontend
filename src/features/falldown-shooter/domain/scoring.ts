// 落ち物シューティング 得点とライン成立のルール

import type { GameState, GameStatus, LineSettlement } from './types';
import { CONFIG, SIMULTANEOUS_LINE_BONUS } from './constants';
import { gameLogic } from './game-logic';
import { stageDomain } from './stage';

export const scoringDomain = {
  /**
   * 1ステージで、壊したマスから入る点の上限（難易度倍率を掛ける前）。
   * 必要ライン数を埋めるマス数ぶんまで。ラインを揃えずに撃ち続けて稼げないようにする
   */
  getCellPointsLimit: (linesNeeded: number): number =>
    linesNeeded * CONFIG.grid.width * CONFIG.score.block,

  /** 壊したマスの点を足す。points は難易度倍率を掛ける前の点 */
  addCells: (
    state: GameState,
    points: number,
    scoreMultiplier: number
  ): Pick<GameState, 'score' | 'cellPoints'> => {
    const cellPoints = Math.max(
      state.cellPoints,
      Math.min(state.cellPoints + points, scoringDomain.getCellPointsLimit(state.linesNeeded))
    );
    return {
      score: state.score + Math.round((cellPoints - state.cellPoints) * scoreMultiplier),
      cellPoints,
    };
  },

  /** 消えたラインの点と本数を足し、ステージの行方を決める。grid はラインを消した後の盤面 */
  settleLines: (
    state: GameState,
    grid: (string | null)[][],
    cleared: number,
    scoreMultiplier: number,
    comboMultiplier: number
  ): LineSettlement => {
    const baseScore = cleared * CONFIG.score.line * state.stage * scoreMultiplier;
    const bonusMultiplier = (SIMULTANEOUS_LINE_BONUS[cleared] ?? 1.0) * comboMultiplier;
    const lines = state.lines + cleared;

    let outcome: GameStatus = 'playing';
    if (lines >= state.linesNeeded) {
      outcome = stageDomain.isFinal(state.stage) ? 'ending' : 'clear';
    } else if (gameLogic.isGameOver(grid)) {
      outcome = 'over';
    }

    return {
      changes: {
        grid,
        playerY: gameLogic.calculatePlayerY(grid),
        score: state.score + Math.round(baseScore * bonusMultiplier),
        lines,
        stats: { ...state.stats, lines: state.stats.lines + cleared },
      },
      baseScore,
      bonusMultiplier,
      outcome,
    };
  },
};
