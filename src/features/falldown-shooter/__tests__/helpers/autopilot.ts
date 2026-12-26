// 本番と同じ刻みでゲームのルールを動かし、簡単な手順で遊ばせる（スキルとパワーアップは使わない）

import type { Difficulty, GameState, GameStatus } from '../../domain/types';
import { blockDomain } from '../../domain/block';
import { bulletDomain } from '../../domain/bullet';
import { getComboMultiplier } from '../../domain/combo';
import { COMBO_CONFIG, CONFIG } from '../../domain/constants';
import { DIFFICULTIES } from '../../domain/difficulty';
import { gameLogic } from '../../domain/game-logic';
import { gridDomain } from '../../domain/grid';
import { scoringDomain } from '../../domain/scoring';
import { stageDomain } from '../../domain/stage';
import { createSeededRandom } from '../../../../tests/seeded-random';

const { width: W, height: H } = CONFIG.grid;
const STEP_MS = 10;

export interface AutopilotOptions {
  seed: number;
  stage: number;
  difficulty?: Difficulty;
  /** false なら何も撃たない */
  shoots?: boolean;
  /** 1マス動くのにかかる時間 */
  moveMs?: number;
  limitMs?: number;
}

export interface AutopilotResult {
  state: GameState;
  outcome: GameStatus;
  elapsedMs: number;
  maxCombo: number;
  /** ライン消しに掛かったコンボ倍率 */
  lineMultipliers: number[];
}

/** 一番低くまで落ちてきたマスの下へ動き、真下に来たら撃つ */
export const runAutopilot = ({
  seed,
  stage,
  difficulty = 'normal',
  shoots = true,
  moveMs = 150,
  limitMs = 300_000,
}: AutopilotOptions): AutopilotResult => {
  const random = createSeededRandom(seed);
  const { spawnMultiplier, fallMultiplier, scoreMultiplier } = DIFFICULTIES[difficulty];
  let state = stageDomain.create(stage, 0, W, H);
  let outcome: GameStatus = 'playing';
  let playerX = Math.floor(W / 2);
  let combo = 0;
  let maxCombo = 0;
  const lineMultipliers: number[] = [];
  let [spawnedAt, fellAt, movedAt, firedAt, hitAt, now] = [-Infinity, 0, 0, -Infinity, 0, 0];

  const registerHits = (count: number) => {
    if (!count) return;
    combo += count;
    hitAt = now;
    maxCombo = Math.max(maxCombo, combo);
  };
  const settle = (landedGrid: (string | null)[][]) => {
    const { grid, cleared } = gridDomain.clearFullLines(landedGrid);
    const multiplier = getComboMultiplier(combo);
    const result = scoringDomain.settleLines(state, grid, cleared, scoreMultiplier, multiplier);
    state = { ...state, ...result.changes };
    outcome = result.outcome;
    if (cleared) lineMultipliers.push(multiplier);
    registerHits(cleared);
  };

  for (; now < limitMs && outcome === 'playing'; now += STEP_MS) {
    state.time = Math.floor(now / 1000);
    if (now - hitAt >= COMBO_CONFIG.windowMs) combo = 0;

    if (now - spawnedAt > gameLogic.getSpawnInterval(state.time, stage, spawnMultiplier) && gameLogic.canSpawnBlock(state.blocks)) {
      state.blocks = [...state.blocks, blockDomain.create(random, W, state.blocks, 0, stageDomain.getRule(stage).hardChance)];
      spawnedAt = now;
    }

    if (shoots) {
      const target = state.blocks
        .flatMap(blockDomain.getCells)
        .filter(c => c.y >= 0 && c.y < state.playerY)
        .sort((a, b) => b.y - a.y || Math.abs(a.x - playerX) - Math.abs(b.x - playerX))[0];
      if (target && target.x !== playerX && now - movedAt >= moveMs) {
        playerX += Math.sign(target.x - playerX);
        movedAt = now;
      }
      if (target?.x === playerX && now - firedAt >= CONFIG.timing.bullet.cooldown) {
        state.bullets = [...state.bullets, bulletDomain.create(random, playerX, state.playerY - 1)];
        firedAt = now;
      }
    }

    if (now % CONFIG.timing.bullet.speed === 0 && state.bullets.length) {
      const shot = gameLogic.processBullets(random, state.bullets, state.blocks, state.grid, W, H, () => undefined);
      state = { ...state, bullets: shot.bullets, blocks: shot.blocks, grid: shot.grid, ...scoringDomain.addCells(state, shot.score, scoreMultiplier) };
      registerHits(shot.hitCount);
      if (shot.knocked.length) settle(gameLogic.dropCells(shot.knocked, state.blocks, state.grid).grid);
      if (outcome !== 'playing') break;
    }

    if (now - fellAt >= gameLogic.getFallSpeed(state.time, stage, false, fallMultiplier)) {
      fellAt = now;
      const { falling, landing } = gameLogic.processBlockFalling(state.blocks, state.grid, H);
      state = { ...state, blocks: falling };
      if (landing.length) settle(blockDomain.placeOnGrid(landing, state.grid));
    }
  }

  return { state, outcome, elapsedMs: now, maxCombo, lineMultipliers };
};
