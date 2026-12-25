// スキルシステム管理フックのテスト

import { renderHook, act } from '@testing-library/react';
import type { Difficulty, GameState, SkillType } from '../../domain/types';
import { useLineSettlement } from './use-line-settlement';
import { useSkillCharge } from './use-skill-charge';
import { useSkillSystem } from './use-skill-system';
import { DIFFICULTIES } from '../../domain/difficulty';
import { createBlock, createGameState, createGrid } from '../../__tests__/helpers/factories';

jest.mock('../../../../shared/storage/score-storage', () => ({
  saveScore: jest.fn().mockResolvedValue(undefined),
}));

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
  const { result } = renderHook(() => {
    const charge = useSkillCharge(1, false);
    const settleLines = useLineSettlement({
      gameState,
      soundEnabled: false,
      difficulty,
      comboMultiplier: 1,
      setStatus: jest.fn(),
      loadHighScore: jest.fn(),
      addCharge: charge.addCharge,
    });
    const { scoreMultiplier } = DIFFICULTIES[difficulty];
    const skillSystem = useSkillSystem({ gameState, playerX: 5, soundEnabled: false, charge, scoreMultiplier, settleLines });
    return { ...charge, ...skillSystem };
  });
  act(() => result.current.setSkillCharge(100));
  act(() => result.current.activateSkill(skill));
  return { state: stateRef.current, skillCharge: result.current.skillCharge };
};

describe('useSkillSystem のスコア', () => {
  // レーザー: 積まれた1マス＋落下中2マス、全画面爆破: 落下中2マス、ライン消去: 1ライン分
  test.each<[SkillType, number, number, number]>([
    ['laser', 30, 24, 45],
    ['blast', 20, 16, 30],
    ['clear', 100, 80, 150],
  ])('%s の点に難易度のスコア倍率が掛かること', (skill, normal, easy, hard) => {
    expect(runSkill(skill, 'normal').state.score).toBe(normal);
    expect(runSkill(skill, 'easy').state.score).toBe(easy);
    expect(runSkill(skill, 'hard').state.score).toBe(hard);
  });
});

describe('ライン消去スキル', () => {
  test('最下段を消し、1ライン分として数えること', () => {
    const { state } = runSkill('clear');
    expect(state.lines).toBe(1);
    expect(state.grid[17].every(c => c === null)).toBe(true);
  });

  test('最下段が空なら何も起きず、ゲージも減らないこと', () => {
    const { state, skillCharge } = runSkill('clear', 'normal', createGrid());
    expect(state.lines).toBe(0);
    expect(skillCharge).toBe(100);
  });
});
