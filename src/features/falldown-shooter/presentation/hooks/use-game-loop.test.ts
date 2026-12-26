// ゲームループのスコア計算のテスト

import { renderHook, act } from '@testing-library/react';
import type { Difficulty, GameState } from '../../domain/types';
import { useGameLoop } from './use-game-loop';
import { useLineSettlement } from './use-line-settlement';
import { createBlock, createBullet, createGameState, createGrid } from '../../__tests__/helpers/factories';

interface LoopOptions {
  setStatus?: jest.Mock;
  saveRecord?: jest.Mock;
  addCharge?: jest.Mock;
  onDrop?: jest.Mock;
  difficulty?: Difficulty;
  comboMultiplier?: number;
}

/** 指定の状態からループを動かし、経過後の状態を返す */
const runLoop = (initial: GameState, elapsedMs: number, options: LoopOptions = {}): GameState => {
  const stateRef = { current: initial };
  const gameState = {
    state: stateRef.current,
    stateRef,
    updateState: (changes: Partial<GameState>) => {
      Object.assign(stateRef.current, changes);
    },
    resetState: jest.fn(),
  };
  const difficulty = options.difficulty ?? 'normal';
  const addCharge = options.addCharge ?? jest.fn();
  renderHook(() => {
    const settleLines = useLineSettlement({
      gameState,
      soundEnabled: false,
      difficulty,
      comboMultiplier: options.comboMultiplier ?? 1,
      setStatus: options.setStatus ?? jest.fn(),
      saveRecord: options.saveRecord ?? jest.fn(),
      addCharge,
    });
    useGameLoop({
      gameState,
      isPlaying: true,
      powers: { slow: false },
      soundEnabled: false,
      handlePowerUp: jest.fn(),
      difficulty,
      settleLines,
      addCharge,
      onDrop: options.onDrop,
    });
  });
  act(() => {
    jest.advanceTimersByTime(elapsedMs);
  });
  return stateRef.current;
};

/** 左端だけ空いた行を下から指定数並べ、そこへはまるブロックを着地直前に置いた状態を作る */
const createLandingState = (lines: number, stage: number): GameState => {
  const grid = createGrid();
  for (let y = grid.length - lines; y < grid.length; y++) {
    grid[y] = grid[y].map((_, x) => (x === 0 ? null : 'red'));
  }
  const height = Math.max(lines, 1);
  const block = createBlock({
    x: 0,
    y: grid.length - height,
    shape: Array.from({ length: height }, () => [1]),
  });
  // クリア判定に入らないよう、必要ライン数は大きくしておく
  return createGameState({ grid, blocks: [block], stage, linesNeeded: 99 });
};

// ステージ1・2の最初の落下（420ms・390ms）が1回だけ起きる時間
const ONE_FALL_MS = 420;
const ONE_BULLET_TICK_MS = 30;

describe('useGameLoop のスコア計算', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('ライン消し', () => {
    test.each([
      [0, 0],
      [1, 100],
      [2, 300],
      [3, 600],
      [4, 1200],
    ])('%i ライン同時消し（ステージ1、倍率1.0）で %i 点になること', (lines, expected) => {
      const state = runLoop(createLandingState(lines, 1), ONE_FALL_MS);
      expect(state.lines).toBe(lines);
      expect(state.score).toBe(expected);
    });

    test('コンボ倍率が適用されること', () => {
      const state = runLoop(createLandingState(1, 1), ONE_FALL_MS, { comboMultiplier: 1.5 });
      expect(state.score).toBe(150);
    });

    test('ステージ倍率とコンボ倍率が同時に適用されること', () => {
      const state = runLoop(createLandingState(2, 2), ONE_FALL_MS, { comboMultiplier: 1.5 });
      expect(state.score).toBe(900);
    });
  });

  describe('ブロック破壊', () => {
    const createHitState = (hits: number): GameState =>
      createGameState({
        blocks: Array.from({ length: hits }, (_, i) => createBlock({ id: `b${i}`, x: i, y: 9 })),
        bullets: Array.from({ length: hits }, (_, i) => createBullet({ id: `s${i}`, x: i, y: 10 })),
      });

    test('ヒット数に応じたスコアになること', () => {
      expect(runLoop(createHitState(3), ONE_BULLET_TICK_MS).score).toBe(30);
    });

    test('難易度のスコア倍率（Hard 1.5倍）が適用されること', () => {
      const state = runLoop(createHitState(2), ONE_BULLET_TICK_MS, { difficulty: 'hard' });
      expect(state.score).toBe(30);
    });
  });

  describe('撃ち落とし', () => {
    /** 最下段の右端だけが空いた盤面で、右端の上を落ちるマスを撃つ */
    const createFinishingShot = (overrides: Partial<GameState> = {}): GameState => {
      const grid = createGrid();
      grid[17] = grid[17].map((_, x) => (x === 11 ? null : 'red'));
      return createGameState({
        grid,
        blocks: [createBlock({ x: 11, y: 9 })],
        bullets: [createBullet({ x: 11, y: 10 })],
        linesNeeded: 99,
        ...overrides,
      });
    };

    test('撃ち落としたマスが穴を埋めると、その場でラインが消えること', () => {
      const onDrop = jest.fn();
      const state = runLoop(createFinishingShot(), ONE_BULLET_TICK_MS, { onDrop });
      expect(state.lines).toBe(1);
      expect(state.score).toBe(10 + 100);
      expect(state.grid.flat().every(c => c === null)).toBe(true);
      expect(state.blocks).toEqual([]);
      expect(onDrop).toHaveBeenCalledWith([expect.objectContaining({ x: 11, y: 9, toX: 11, toY: 17 })]);
    });

    test('ゲージは、ステージとコンボの倍率を入れない点で溜まること', () => {
      const addCharge = jest.fn();
      runLoop(createFinishingShot({ stage: 4 }), ONE_BULLET_TICK_MS, { addCharge, comboMultiplier: 5 });
      expect(addCharge.mock.calls).toEqual([[10], [100]]);
    });

    test('クリアした後に続けて着地しても、記録を二重に保存しないこと', () => {
      const setStatus = jest.fn();
      const saveRecord = jest.fn();
      const blocks = [createBlock({ x: 11, y: 9 }), createBlock({ id: 'later', x: 0, y: 16 })];
      runLoop(createFinishingShot({ linesNeeded: 1, blocks }), 1500, { setStatus, saveRecord });
      expect(setStatus.mock.calls).toEqual([['clear']]);
      expect(saveRecord).toHaveBeenCalledTimes(1);
    });

    test('撃ち落とした数と消したラインを、遊びの記録に足すこと', () => {
      const stats = { lines: 3, shotCells: 40, maxCombo: 5, seconds: 60 };
      expect(runLoop(createFinishingShot({ stats }), ONE_BULLET_TICK_MS).stats).toEqual({
        lines: 4,
        shotCells: 41,
        maxCombo: 5,
        seconds: 60,
      });
    });

    test('エンドレスでは、クリアの時点では記録を残さず、ゲームオーバーで残すこと', () => {
      const saveRecord = jest.fn();
      const setStatus = jest.fn();
      const options = { saveRecord, setStatus };
      runLoop(createFinishingShot({ stage: 5, linesNeeded: 1 }), ONE_BULLET_TICK_MS, options);
      expect(setStatus).toHaveBeenCalledWith('clear');
      expect(saveRecord).not.toHaveBeenCalled();

      const grid = createGrid();
      for (let y = 3; y < grid.length; y++) grid[y][0] = 'red';
      const stacked = createGameState({ grid, stage: 5, linesNeeded: 99, blocks: [createBlock({ x: 0, y: 2 })] });
      runLoop(stacked, 1000, options);
      expect(setStatus).toHaveBeenLastCalledWith('over');
      expect(saveRecord).toHaveBeenCalledTimes(1);
    });
  });
});
