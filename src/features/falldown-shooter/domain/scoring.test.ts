// 得点とライン成立のルールのテスト

import { CONFIG } from './constants';
import { DIFFICULTIES, DIFFICULTY_ORDER } from './difficulty';
import { getComboMultiplier } from './combo';
import { scoringDomain } from './scoring';
import { createGameState, createGrid } from '../__tests__/helpers/factories';

const FINAL_STAGE = CONFIG.stages.length;
const FINAL_LINES = CONFIG.stages[FINAL_STAGE - 1];

describe('scoringDomain.addCells', () => {
  test('マスの点に難易度倍率が掛かること', () => {
    const state = createGameState({ score: 100 });
    expect(scoringDomain.addCells(state, 30, 1.5)).toEqual({ score: 145, cellPoints: 30 });
  });

  test('ステージの必要ライン分のマス数を超えた分は、点にならないこと', () => {
    const limit = 2 * CONFIG.grid.width * CONFIG.score.block;
    const state = createGameState({ linesNeeded: 2, cellPoints: limit - 10 });
    const next = scoringDomain.addCells(state, 30, 1);
    expect(next).toEqual({ score: 10, cellPoints: limit });
    expect(scoringDomain.addCells({ ...state, ...next }, 30, 1).score).toBe(10);
  });
});

describe('scoringDomain.settleLines', () => {
  const settle = (cleared: number, overrides = {}, grid = createGrid()) =>
    scoringDomain.settleLines(createGameState({ linesNeeded: 3, ...overrides }), grid, cleared, 1.5, 2);

  test('ライン数と、同時消し・ステージ・難易度・コンボの倍率が入った点を返すこと', () => {
    const result = settle(2, { stage: 2, lines: 0, score: 50 });
    expect(result.changes).toMatchObject({ lines: 2, score: 50 + 2 * 100 * 1.5 * 2 * 1.5 * 2 });
    expect(result.outcome).toBe('playing');
  });

  test('必要ライン数に届くとクリア、最終ステージならエンディングになること', () => {
    expect(settle(1, { lines: 2 }).outcome).toBe('clear');
    expect(settle(1, { lines: 2, stage: FINAL_STAGE }).outcome).toBe('ending');
  });

  test('デンジャーラインまで積もるとゲームオーバーになること', () => {
    const grid = createGrid();
    grid[CONFIG.dangerLine][0] = 'red';
    expect(settle(0, {}, grid).outcome).toBe('over');
  });
});

describe('稼ぎの抜け道', () => {
  /** 最終面で、ラインを揃えずに撃ち続けた得点。3方向の弾がすべて当たり続ける、実際より有利な条件 */
  const stallScore = (minutes: number, scoreMultiplier: number): number => {
    const shots = Math.floor((minutes * 60_000) / CONFIG.timing.bullet.cooldown);
    let state = createGameState({ stage: FINAL_STAGE, linesNeeded: FINAL_LINES });
    for (let i = 0; i < shots; i++) {
      state = { ...state, ...scoringDomain.addCells(state, 3 * CONFIG.score.block, scoreMultiplier) };
    }
    return state.score;
  };

  /** 最終面を最短でクリアした得点。コンボなしで1本ずつ消し、マスの点は数えない、実際より不利な条件 */
  const clearScore = (scoreMultiplier: number): number => {
    let state = createGameState({ stage: FINAL_STAGE, linesNeeded: FINAL_LINES });
    for (let i = 0; i < FINAL_LINES; i++) {
      state = { ...state, ...scoringDomain.settleLines(state, state.grid, 1, scoreMultiplier, 1).changes };
    }
    return state.score;
  };

  test.each(DIFFICULTY_ORDER)('最終面で5分撃ち続けても、最短クリアの得点を上回らないこと（%s）', key => {
    const { scoreMultiplier } = DIFFICULTIES[key];
    expect(stallScore(5, scoreMultiplier)).toBeLessThan(clearScore(scoreMultiplier));
    // 時間を延ばしても増えない
    expect(stallScore(10, scoreMultiplier)).toBe(stallScore(5, scoreMultiplier));
  });
});

describe('getComboMultiplier', () => {
  test.each([[0, 1], [1, 1], [2, 1.5], [3, 2], [5, 3], [8, 4.5], [9, 4.5], [10, 5], [99, 5]])(
    '%i コンボの倍率は %f であること',
    (count, expected) => expect(getComboMultiplier(count)).toBe(expected)
  );
});
