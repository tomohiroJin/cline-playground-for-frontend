// スキルシステム管理フックのテスト

import { renderHook, act } from '@testing-library/react';
import type { Difficulty, GameState, SkillType } from '../../domain/types';
import { useLineSettlement } from './use-line-settlement';
import { useSkillCharge } from './use-skill-charge';
import { useSkillSystem } from './use-skill-system';
import { DIFFICULTIES } from '../../domain/difficulty';
import { createBlock, createGameState, createGrid } from '../../__tests__/helpers/factories';

/** 5列目に2段、6列目に1段積んだ盤面 */
const createSkillGrid = () => {
  const grid = createGrid();
  grid[16][5] = 'blue';
  grid[17][5] = 'red';
  grid[17][6] = 'red';
  return grid;
};

/** ゲージを満タンにしてスキルを1回使い、使った後の状態とゲージを返す */
const runSkill = (skill: SkillType, difficulty: Difficulty = 'normal', grid = createSkillGrid(), blocks = [createBlock({ x: 5, y: 8, shape: [[1], [1]] })]) => {
  const stateRef = { current: createGameState({ grid, blocks, linesNeeded: 99 }) };
  const gameState = {
    state: stateRef.current,
    stateRef,
    updateState: (changes: Partial<GameState>) => {
      Object.assign(stateRef.current, changes);
    },
    resetState: jest.fn(),
  };
  const onDrop = jest.fn();
  const { result } = renderHook(() => {
    const charge = useSkillCharge(1, false);
    const settleLines = useLineSettlement({
      gameState,
      soundEnabled: false,
      difficulty,
      comboMultiplier: 1,
      setStatus: jest.fn(),
      saveRecord: jest.fn(),
      addCharge: charge.addCharge,
    });
    const { scoreMultiplier } = DIFFICULTIES[difficulty];
    const skillSystem = useSkillSystem({ gameState, playerX: 5, soundEnabled: false, charge, scoreMultiplier, settleLines, onPowerUp: jest.fn(), onDrop });
    return { ...charge, ...skillSystem };
  });
  act(() => result.current.setSkillCharge(100));
  act(() => result.current.activateSkill(skill));
  return { state: stateRef.current, skillCharge: result.current.skillCharge, onDrop };
};

describe('useSkillSystem のスコア', () => {
  // レーザー: 崩した1マス、一斉射撃: 5列目で一番下の1マス、最下段消し: 最下段の2マス
  test.each<[SkillType, number, number, number]>([
    ['laser', 10, 8, 15],
    ['blast', 10, 8, 15],
    ['clear', 20, 16, 30],
  ])('%s の点に難易度のスコア倍率が掛かること', (skill, normal, easy, hard) => {
    expect(runSkill(skill, 'normal').state.score).toBe(normal);
    expect(runSkill(skill, 'easy').state.score).toBe(easy);
    expect(runSkill(skill, 'hard').state.score).toBe(hard);
  });
});

/** 最下段を、指定した列だけ空けて埋めた盤面 */
const createBottomRow = (...gaps: number[]) => {
  const grid = createGrid();
  grid[17] = grid[17].map((_, x) => (gaps.includes(x) ? null : 'red'));
  return grid;
};

describe('縦レーザー', () => {
  test('自機の列の山が低い列へ移り、軌跡が出て、落下中のブロックはそのまま残ること', () => {
    const { state, onDrop } = runSkill('laser');
    expect(state.grid[16][5]).toBeNull();
    expect(state.grid[17][4]).toBe('blue');
    expect(state.blocks).toHaveLength(1);
    expect(onDrop).toHaveBeenCalledWith([{ x: 5, y: 16, toX: 4, toY: 17, color: 'blue' }]);
  });

  test('崩したマスで揃ったラインは、目標のライン数に数えること', () => {
    const grid = createBottomRow(0);
    grid[16][5] = 'blue';
    expect(runSkill('laser', 'normal', grid).state.lines).toBe(1);
  });
});

describe('一斉射撃', () => {
  test('当たったマスだけが積もり、軌跡と撃ち落としの数に入ること', () => {
    const { state, onDrop } = runSkill('blast', 'normal', createGrid());
    expect(state.blocks).toHaveLength(1);
    expect(state.grid[17][5]).toBe('#FF0000');
    expect(state.stats.shotCells).toBe(1);
    expect(onDrop).toHaveBeenCalledWith([expect.objectContaining({ x: 5, y: 9 })]);
  });

  test('揃ったラインは消え、目標のライン数に数えること', () => {
    const { state } = runSkill('blast', 'normal', createBottomRow(5));
    expect(state.lines).toBe(1);
    expect(state.score).toBe(10 + 100);
  });
});

describe('最下段を消すスキル', () => {
  test('空きが多い段は、消して1段下げるだけで、目標のライン数には数えないこと', () => {
    const { state } = runSkill('clear');
    expect(state.lines).toBe(0);
    expect(state.stats.lines).toBe(0);
    expect(state.grid[17][5]).toBe('blue');
    expect(state.grid.flat().filter(Boolean)).toHaveLength(1);
    // 山が下がった分、自機も下がる
    expect(state.playerY).toBe(16);
  });

  test('あと少しで揃う段は、1ライン分として数え、ラインの点だけが入ること', () => {
    const { state } = runSkill('clear', 'normal', createBottomRow(0, 1, 2, 3));
    expect(state.lines).toBe(1);
    expect(state.score).toBe(100);
  });
});

describe('効き目が無いとき', () => {
  test.each<[string, SkillType, GameState['blocks'] | undefined]>([
    ['崩せる山が無い', 'laser', undefined],
    ['落下中のマスが無い', 'blast', []],
    ['最下段が空', 'clear', undefined],
  ])('%sなら、%s は何も起きず、ゲージも減らないこと', (_, skill, blocks) => {
    const { state, skillCharge } = runSkill(skill, 'normal', createGrid(), blocks);
    expect(state.score).toBe(0);
    expect(skillCharge).toBe(100);
  });
});
