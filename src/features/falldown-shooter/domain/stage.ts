// 落ち物シューティング ステージモジュール

import type { Difficulty, GameState, RunStats, StageRule } from './types';
import { CONFIG, EMPTY_STATS, ENDLESS_RULES, STAGE_LAYOUT_COLOR, STAGE_RULES } from './constants';
import { gridDomain } from './grid';

/** 下から詰めた盤面を作る。layout は上の行から順に並べ、# がマス */
const createGrid = (layout: readonly string[], width: number, height: number): (string | null)[][] => {
  const grid = gridDomain.create(width, height);
  layout.forEach((row, i) => {
    const y = height - layout.length + i;
    [...row].forEach((mark, x) => {
      if (mark === '#') grid[y][x] = STAGE_LAYOUT_COLOR;
    });
  });
  return grid;
};

export const stageDomain = {
  create: (
    num: number,
    score: number,
    width: number,
    height: number,
    stats: RunStats = EMPTY_STATS
  ): GameState => {
    const grid = createGrid(stageDomain.getRule(num).layout, width, height);
    return {
      grid,
      blocks: [],
      bullets: [],
      score,
      cellPoints: 0,
      stage: num,
      lines: 0,
      linesNeeded: stageDomain.getLinesNeeded(num),
      playerY: Math.min(height - 2, gridDomain.findHighestRow(grid) - 1),
      time: 0,
      stats,
    };
  },

  isFinal: (stage: number): boolean => stage === CONFIG.stages.length,

  /** 全ステージをクリアした後の続きか */
  isEndless: (stage: number): boolean => stage > CONFIG.stages.length,

  getLinesNeeded: (stage: number): number => {
    if (!stageDomain.isEndless(stage)) return CONFIG.stages[stage - 1];
    const { linesStep, maxLines } = CONFIG.endless;
    const extra = stage - CONFIG.stages.length;
    return Math.min(maxLines, CONFIG.stages[CONFIG.stages.length - 1] + extra * linesStep);
  },

  /** ステージの始まりの盤面と、出るブロックの性質。エンドレスでは順に繰り返す */
  getRule: (stage: number): StageRule =>
    stageDomain.isEndless(stage)
      ? ENDLESS_RULES[(stage - CONFIG.stages.length - 1) % ENDLESS_RULES.length]
      : STAGE_RULES[stage - 1],

  /** エンドレスで進むほど、ブロックの出る間隔を縮める倍率 */
  getSpawnScale: (stage: number): number => {
    const extra = Math.max(0, stage - CONFIG.stages.length);
    return Math.max(CONFIG.endless.minSpawnScale, 1 - extra * CONFIG.endless.spawnScaleStep);
  },

  /** ランキングの枠。通常の記録の枠は、エンドレスを足す前と同じ */
  getRecordKey: (difficulty: Difficulty, stage: number): string =>
    stageDomain.isEndless(stage) ? `${difficulty}-endless` : difficulty,
};
