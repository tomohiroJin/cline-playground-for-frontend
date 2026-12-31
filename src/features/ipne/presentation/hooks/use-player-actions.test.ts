/**
 * プレイヤーの操作のテスト
 */
import { act, renderHook } from '@testing-library/react';
import { createPlayer } from '../../domain/entities/player';
import { Direction } from '../../domain/types/world';
import { ScreenState } from '../../domain/types/game-state';
import { createTestMap } from '../../__tests__/test-utils';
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
