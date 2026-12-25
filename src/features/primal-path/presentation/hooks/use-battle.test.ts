/**
 * useBattle のテスト（敵を倒してから次へ進むまでの待ち時間）
 */
import { useReducer } from 'react';
import { renderHook, act } from '@testing-library/react';
import { useBattle } from './use-battle';
import { gameReducer } from './reducers/game-reducer';
import type { GameState, RunState } from '../../domain/types/game-state';
import { DIFFS } from '../../domain/constants/difficulty';
import { makeGameState, makeRun } from '../../__tests__/test-helpers';

const SPEED = 600;

/** あと1撃で倒せる敵との戦闘を始める */
function startBattle(overrides: Partial<GameState> = {}, runOverrides: Partial<RunState> = {}) {
  const run = makeRun({
    atk: 100,
    en: { n: '獲物', hp: 1, mhp: 10, atk: 1, def: 0, bone: 7 },
    ...runOverrides,
  });
  const initial = makeGameState({ phase: 'battle', battleSpd: SPEED, run, ...overrides });
  return renderHook(() => {
    const [state, dispatch] = useReducer(gameReducer, initial);
    useBattle(state, dispatch);
    return { state, dispatch };
  });
}

const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

describe('敵を倒した後の待ち時間', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0.99);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([
    ['速くする', [100]],
    ['一時停止して戻す', [0, SPEED]],
    ['何度も切り替える', [100, SPEED, 100, SPEED]],
  ])('%s操作をしても、骨と撃破数は1体分だけ入る', (_name, speeds) => {
    const { result } = startBattle();
    advance(SPEED);
    expect(result.current.state.run).toMatchObject({ bE: 7, kills: 1 });

    for (const speed of speeds) {
      act(() => { result.current.dispatch({ type: 'CHANGE_SPEED', speed }); });
      advance(150);
    }
    advance(1000);

    expect(result.current.state.run).toMatchObject({ bE: 7, kills: 1 });
    expect(result.current.state.phase).not.toBe('battle');
  });

  it('最終ボスを倒した後に速度を変えても、撃破は1回だけ数える', () => {
    const { result } = startBattle({ finalMode: true }, { _fPhase: 1 });
    advance(SPEED);
    act(() => { result.current.dispatch({ type: 'CHANGE_SPEED', speed: 100 }); });
    advance(150);
    expect(result.current.state.run?.kills).toBe(1);
    advance(1000);
    expect(result.current.state).toMatchObject({ phase: 'over', gameResult: true });
  });

  it('最終ボスの連戦では、待ち時間に速度を変えても次のボスとの戦闘が始まる', () => {
    const { result } = startBattle({ finalMode: true }, { _fPhase: 1, _fbk: 'ft', dd: { ...DIFFS[0], bb: 2 } });
    advance(SPEED);
    act(() => { result.current.dispatch({ type: 'CHANGE_SPEED', speed: 100 }); });
    advance(800);
    expect(result.current.state.run).toMatchObject({ _fPhase: 2, kills: 1 });
    const turn = result.current.state.run?.turn ?? 0;
    advance(100);
    expect(result.current.state.run?.turn).toBe(turn + 1);
  });

  it('待ち時間のうちに降伏したら、次へ進む処理は届かない', () => {
    const { result } = startBattle();
    advance(SPEED);
    act(() => { result.current.dispatch({ type: 'SURRENDER' }); });
    const bones = result.current.state.save.bones;
    advance(2000);
    expect(result.current.state.phase).toBe('over');
    expect(result.current.state.save.bones).toBe(bones);
  });
});
