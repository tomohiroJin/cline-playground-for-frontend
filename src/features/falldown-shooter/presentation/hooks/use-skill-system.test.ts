// スキルシステム管理フックのテスト

import { renderHook, act } from '@testing-library/react';
import type { Difficulty, GameState, SkillType } from '../../domain/types';
import { useLineSettlement } from './use-line-settlement';
import { useSkillCharge } from './use-skill-charge';
import { useSkillSystem } from './use-skill-system';
import { DIFFICULTIES } from '../../domain/difficulty';
import { createBlock, createGameState, createGrid } from '../../__tests__/helpers/factories';

const createSkillGrid = () => {
  const grid = createGrid();
  grid[17][5] = 'red';
  grid[17][6] = 'red';
  return grid;
};

/** ゲージを満タンにしてスキルを1回使い、使った後の状態とゲージを返す */
const runSkill = (skill: SkillType, difficulty: Difficulty = 'normal', grid = createSkillGrid()) => {
  const blocks = [createBlock({ x: 5, y: 8, shape: [[1], [1]] })];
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
    const skillSystem = useSkillSystem({ gameState, playerX: 5, soundEnabled: false, charge, scoreMultiplier, settleLines, onDrop });
    return { ...charge, ...skillSystem };
  });
  act(() => result.current.setSkillCharge(100));
  act(() => result.current.activateSkill(skill));
  return { state: stateRef.current, skillCharge: result.current.skillCharge, onDrop };
};

describe('useSkillSystem のスコア', () => {
  // レーザー: 積まれた1マス＋落下中2マス、撃ち落とし: 落下中2マス、最下段消し: 積まれた2マス
  test.each<[SkillType, number, number, number]>([
    ['laser', 30, 24, 45],
    ['blast', 20, 16, 30],
    ['clear', 20, 16, 30],
  ])('%s の点に難易度のスコア倍率が掛かること', (skill, normal, easy, hard) => {
    expect(runSkill(skill, 'normal').state.score).toBe(normal);
    expect(runSkill(skill, 'easy').state.score).toBe(easy);
    expect(runSkill(skill, 'hard').state.score).toBe(hard);
  });
});

describe('全部撃ち落とすスキル', () => {
  test('落下中のマスを積もらせ、軌跡と撃ち落としの数に入れること', () => {
    const { state, onDrop } = runSkill('blast');
    expect(state.blocks).toEqual([]);
    expect(state.grid.flat().filter(Boolean)).toHaveLength(4);
    expect(state.stats.shotCells).toBe(2);
    expect(onDrop).toHaveBeenCalledWith([expect.objectContaining({ y: 9 }), expect.objectContaining({ y: 8 })]);
  });

  test('揃ったラインは消え、目標のライン数に数えること', () => {
    const grid = createGrid();
    grid[17] = grid[17].map((_, x) => (x === 5 ? null : 'red'));
    const { state } = runSkill('blast', 'normal', grid);
    expect(state.lines).toBe(1);
    expect(state.score).toBe(20 + 100);
  });
});

describe('最下段を消すスキル', () => {
  test('最下段を消して1段下げるが、目標のライン数には数えないこと', () => {
    const grid = createSkillGrid();
    grid[16][5] = 'blue';
    const { state } = runSkill('clear', 'normal', grid);
    expect(state.lines).toBe(0);
    expect(state.stats.lines).toBe(0);
    expect(state.grid[17][5]).toBe('blue');
    expect(state.grid.flat().filter(Boolean)).toHaveLength(1);
    // 山が下がった分、自機も下がる
    expect(state.playerY).toBe(16);
  });

  test('最下段が空なら何も起きず、ゲージも減らないこと', () => {
    const { state, skillCharge } = runSkill('clear', 'normal', createGrid());
    expect(state.score).toBe(0);
    expect(skillCharge).toBe(100);
  });
});
