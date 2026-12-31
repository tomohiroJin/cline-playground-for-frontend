/**
 * プレイヤーの操作のテスト
 */
import { act, renderHook } from '@testing-library/react';
import { createPlayer } from '../../domain/entities/player';
import { Direction } from '../../domain/types/world';
import { ScreenState } from '../../domain/types/game-state';
import { createTestEnemy, createTestMap } from '../../__tests__/test-utils';
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { getStageConfig } from '../../domain/config/stage-config';
import { createComboState } from '../../domain/services/combo-service';
import { Enemy, EnemyState } from '../../domain/types/enemy';
import { Player } from '../../domain/types/player';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { FloatingTextManager } from '../effects/floating-text';
import type { GameState } from './use-game-state';
import { usePlayerActions } from './use-player-actions';

jest.mock('../../infrastructure/audio/sound-effect');

describe('usePlayerActions', () => {
  it('描画が追いつく前に動いても、直前に拾った鍵を失わないこと', () => {
    const map = createTestMap(10, 10);
    const drawn = createPlayer(5, 5);
    const setPlayer = jest.fn();
    const state = {
      screen: ScreenState.GAME,
      isPaused: false,
      clock: { now: () => 1000 },
      map,
      mapRef: { current: map },
      // 画面はまだ古い状態だが、最新の状態では鍵を拾っている
      player: drawn,
      playerRef: { current: { ...drawn, hasKey: true } },
      enemiesRef: { current: [] },
      wallsRef: { current: [] },
      comboStateRef: { current: { count: 0 } },
      setPlayer,
      setMapState: jest.fn(),
    } as unknown as GameState;

    const { result } = renderHook(() =>
      usePlayerActions(state, { current: [] }, { current: new FloatingTextManager() })
    );
    act(() => result.current.handleMove(Direction.RIGHT));

    expect(setPlayer).toHaveBeenCalledWith(expect.objectContaining({ x: 6, y: 5, hasKey: true }));
  });
});

const NOW = 5000;

/** 状態を ref に持つ、操作のテスト用の土台 */
const setup = (player: Partial<Player> = {}, enemies: Enemy[] = []) => {
  const map = createTestMap(12, 12);
  const refs = {
    playerRef: { current: { ...createPlayer(5, 5), direction: Direction.RIGHT, ...player } },
    enemiesRef: { current: enemies }, itemsRef: { current: [] }, wallsRef: { current: [] },
    pendingLevelPointsRef: { current: 0 }, comboStateRef: { current: createComboState() }, mapRef: { current: map },
  };
  const setSkillEffect = jest.fn();
  const state = {
    ...refs, map, screen: ScreenState.GAME, isPaused: false, clock: { now: () => NOW },
    currentStageConfig: getStageConfig(1), idGenerator: new SequentialIdGenerator(),
    setPlayer: (next: Player) => { refs.playerRef.current = next; },
    setEnemies: (next: Enemy[]) => { refs.enemiesRef.current = next; },
    setItems: jest.fn(), setWalls: jest.fn(), setMapState: jest.fn(), setCombatState: jest.fn(),
    setAttackEffect: jest.fn(), setPendingLevelPoints: jest.fn(), setSkillEffect,
  } as unknown as GameState;
  const texts = new FloatingTextManager();
  const { result } = renderHook(() => usePlayerActions(state, { current: [] }, { current: texts }));
  return { actions: result.current, refs, setSkillEffect, textsShown: () => texts.getTexts().map(({ text }) => text) };
};

describe('回避', () => {
  it('押している方向へ、なければ向いている方向へ動く', () => {
    const held = setup();
    act(() => held.actions.handleDash(Direction.UP));
    expect(held.refs.playerRef.current).toMatchObject({ x: 5, y: 3, direction: 'up' });

    const facing = setup();
    act(() => facing.actions.handleDash());
    expect(facing.refs.playerRef.current).toMatchObject({ x: 7, y: 5 });
  });

  it('当たる直前の攻撃をかわすと、見切りの文字が出る', () => {
    const boss = { ...createTestEnemy('boss', 5, 4), state: EnemyState.ATTACK, attackWindupUntil: NOW + 200 };
    const { actions, refs, textsShown } = setup({}, [boss]);
    act(() => actions.handleDash(Direction.DOWN));
    expect(textsShown()).toContain('見切り！');
    expect(refs.playerRef.current.focusUntil).toBeGreaterThan(NOW);
  });
});

describe('職業技', () => {
  const { maxGauge } = GAME_BALANCE.skill;

  it('気力が足りなければ、何も起きない', () => {
    const { actions, setSkillEffect } = setup({ skillGauge: maxGauge - 1 }, [createTestEnemy('patrol', 6, 5)]);
    act(() => actions.handleSkill());
    expect(setSkillEffect).not.toHaveBeenCalled();
  });

  it('倒した敵は、通常の攻撃と同じく撃破数とコンボに入る', () => {
    const enemies = [createTestEnemy('charge', 6, 5), createTestEnemy('charge', 4, 5)].map(enemy => ({ ...enemy, hp: 1 }));
    const { actions, refs, setSkillEffect } = setup({ skillGauge: maxGauge }, enemies);
    act(() => actions.handleSkill());
    expect(refs.playerRef.current).toMatchObject({ killCount: 2, skillGauge: 0 });
    expect(refs.comboStateRef.current.count).toBe(2);
    expect(refs.enemiesRef.current.every(({ isDying }) => isDying)).toBe(true);
    expect(setSkillEffect).toHaveBeenCalledWith(expect.objectContaining({ kind: 'whirlwind' }));
  });
});

it('倒れる演出の途中の敵には、触れても傷つかず通り抜けられる', () => {
  const dying = { ...createTestEnemy('patrol', 6, 5), hp: 0, isDying: true };
  const { actions, refs } = setup({}, [dying]);
  act(() => actions.handleMove(Direction.RIGHT));
  expect(refs.playerRef.current).toMatchObject({ x: 6, damageTaken: 0 });
});
