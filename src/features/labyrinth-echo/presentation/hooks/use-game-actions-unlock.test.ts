import { renderHook, act } from '@testing-library/react';
import { useGameActions } from './use-game-actions';
import type { GameActionsDeps } from './use-game-actions';
import { createInitialState } from './use-game-orchestrator';
import { FX_DEFAULTS } from '../../domain/models/unlock';
import type { MetaState } from '../../domain/models/meta-state';
import { createTestMeta } from '../../__tests__/helpers/factories';

const noop = () => undefined;

/** 指定した知見の状態で購入を試み、メタ状態への変更を返す（変更が無ければ null） */
const purchase = (unlockId: string, overrides: Partial<MetaState>): Partial<MetaState> | null => {
  const meta = createTestMeta(overrides);
  let change: Partial<MetaState> | null = null;
  const deps: GameActionsDeps = {
    state: createInitialState(),
    dispatch: noop,
    fx: FX_DEFAULTS,
    meta,
    events: [],
    sfx: fn => fn(),
    safeTimeout: () => 0 as unknown as ReturnType<typeof setTimeout>,
    doShake: noop,
    flash: noop,
    updateMeta: updater => { change = updater(meta); },
    audioSfx: {
      choice: noop, hit: noop, bigHit: noop, heal: noop, status: noop, clear: noop,
      drain: noop, over: noop, floor: noop, ambient: noop, victory: noop, levelUp: noop,
    },
  };
  const { result } = renderHook(() => useGameActions(deps));
  act(() => { result.current.doUnlock(unlockId); });
  return change;
};

describe('知見の継承の購入', () => {
  // u1 の費用は 3pt
  it('KP が足りて未購入なら、KP を払って解放する', () => {
    expect(purchase('u1', { kp: 10, unlocked: [] })).toEqual({ unlocked: ['u1'], kp: 7 });
  });

  it('KP が足りなければ何も変わらない', () => {
    expect(purchase('u1', { kp: 1, unlocked: [] })).toBeNull();
  });

  it('関門の難易度をクリアするまでは、KP が足りても買えない', () => {
    expect(purchase('u24', { kp: 100, unlocked: [], clearedDifficulties: ['easy'] })).toBeNull();
    expect(purchase('u24', { kp: 100, unlocked: [], clearedDifficulties: ['normal'] })).toEqual({ unlocked: ['u24'], kp: 88 });
  });

  it('購入済みなら何も変わらない', () => {
    expect(purchase('u1', { kp: 100, unlocked: ['u1'] })).toBeNull();
  });

  it('存在しない ID なら何も変わらない', () => {
    expect(purchase('nonexistent', { kp: 100 })).toBeNull();
  });
});
