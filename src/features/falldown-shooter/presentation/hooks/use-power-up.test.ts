// パワーアップ管理フックのテスト

import { renderHook, act } from '@testing-library/react';
import type { GameState } from '../../domain/types';
import { CONFIG } from '../../domain/constants';
import { usePowerUp } from './use-power-up';
import { createGameState, createGrid } from '../../__tests__/helpers/factories';

const setup = (initial: GameState = createGameState(), scoreMultiplier = 1) => {
  const stateRef = { current: initial };
  const gameState = {
    state: stateRef.current,
    stateRef,
    updateState: (changes: Partial<GameState>) => {
      Object.assign(stateRef.current, changes);
    },
    resetState: jest.fn(),
  };
  const hook = renderHook(() => usePowerUp({ gameState, soundEnabled: false, scoreMultiplier }));
  return { ...hook, stateRef };
};

const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

describe('usePowerUp', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('効果時間が過ぎるとパワーアップが切れること', () => {
    const { result } = setup();
    act(() => result.current.handlePowerUp('triple', 0, 0));
    advance(CONFIG.powerUp.duration.triple - 1);
    expect(result.current.powers.triple).toBe(true);
    advance(1);
    expect(result.current.powers.triple).toBe(false);
  });

  test('効果中に同じものを取ると、取り直した時点から効果時間を数えること', () => {
    const { result } = setup();
    act(() => result.current.handlePowerUp('triple', 0, 0));
    advance(5000);
    act(() => result.current.handlePowerUp('triple', 0, 0));
    advance(CONFIG.powerUp.duration.triple - 1);
    expect(result.current.powers.triple).toBe(true);
    advance(1);
    expect(result.current.powers.triple).toBe(false);
  });

  test('別の種類のパワーアップの効果時間には影響しないこと', () => {
    const { result } = setup();
    act(() => result.current.handlePowerUp('pierce', 0, 0));
    advance(3000);
    act(() => result.current.handlePowerUp('triple', 0, 0));
    advance(CONFIG.powerUp.duration.pierce - 3000);
    expect(result.current.powers).toMatchObject({ pierce: false, triple: true });
  });

  test('リセット後に取ったパワーアップが、リセット前のタイマーで切れないこと', () => {
    const { result } = setup();
    act(() => result.current.handlePowerUp('triple', 0, 0));
    advance(5000);
    act(() => result.current.resetPowers());
    expect(result.current.powers.triple).toBe(false);
    act(() => result.current.handlePowerUp('triple', 0, 0));
    advance(CONFIG.powerUp.duration.triple - 1);
    expect(result.current.powers.triple).toBe(true);
  });

  test('爆弾の点に難易度のスコア倍率が掛かること', () => {
    const grid = createGrid();
    grid[10][5] = 'red';
    grid[10][6] = 'red';
    const { result, stateRef } = setup(createGameState({ grid, score: 100 }), 1.5);
    act(() => result.current.handlePowerUp('bomb', 5, 10));
    advance(0);
    expect(stateRef.current.score).toBe(130);
  });
});
