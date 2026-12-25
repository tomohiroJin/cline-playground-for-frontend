// 落ち物シューティング ステージモジュール

import type { GameState } from './types';
import { CONFIG } from './constants';
import { gridDomain } from './grid';

export const stageDomain = {
  create: (num: number, score: number, width: number, height: number): GameState => ({
    grid: gridDomain.create(width, height),
    blocks: [],
    bullets: [],
    score,
    cellPoints: 0,
    stage: num,
    lines: 0,
    linesNeeded: CONFIG.stages[num - 1],
    playerY: height - 2,
    time: 0,
  }),

  isFinal: (stage: number): boolean => stage >= CONFIG.stages.length,
};
