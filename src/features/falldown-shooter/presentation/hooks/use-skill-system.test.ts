// スキルシステム管理フックのテスト

import { renderHook, act } from '@testing-library/react';
import type { GameState, SkillType } from '../../domain/types';
import { useSkillSystem } from './use-skill-system';
import { createBlock, createGameState, createGrid } from '../../__tests__/helpers/factories';

/** ゲージを満タンにしてスキルを1回使い、入った点を返す */
const scoreBySkill = (skill: SkillType, scoreMultiplier: number): number => {
  const grid = createGrid();
  grid[17][5] = 'red';
  grid[17][6] = 'red';
  const blocks = [createBlock({ x: 5, y: 8, shape: [[1], [1]] })];
  const stateRef = { current: createGameState({ grid, blocks }) };
  const gameState = {
    state: stateRef.current,
    stateRef,
    updateState: (changes: Partial<GameState>) => {
      Object.assign(stateRef.current, changes);
    },
    resetState: jest.fn(),
  };
  const { result } = renderHook(() =>
    useSkillSystem({
      gameState,
      playerX: 5,
      isPlaying: true,
      soundEnabled: false,
      skillChargeMultiplier: 1,
      scoreMultiplier,
    })
  );
  act(() => result.current.setSkillCharge(100));
  act(() => result.current.activateSkill(skill));
  return stateRef.current.score;
};

describe('useSkillSystem のスコア', () => {
  // レーザー: 積まれた1マス＋落下中2マス、全画面爆破: 落下中2マス、ライン消去: 最下段2マス
  test.each<[SkillType, number, number, number]>([
    ['laser', 30, 24, 45],
    ['blast', 20, 16, 30],
    ['clear', 20, 16, 30],
  ])('%s の点に難易度のスコア倍率が掛かること', (skill, normal, easy, hard) => {
    expect(scoreBySkill(skill, 1.0)).toBe(normal);
    expect(scoreBySkill(skill, 0.8)).toBe(easy);
    expect(scoreBySkill(skill, 1.5)).toBe(hard);
  });
});
