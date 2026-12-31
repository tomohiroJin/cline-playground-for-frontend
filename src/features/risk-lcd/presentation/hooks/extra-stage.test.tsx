/**
 * 全ステージクリア後の選択・EXTRA・結果の記録の統合テスト
 */
import { act, renderHook } from '@testing-library/react';
import { createMockAudio, dodge, setupMockAudioContext } from '../../__tests__/test-helpers';
import { GhostPlayer } from '../../infrastructure/ghost';
import { useGameEngine } from './use-game-engine';
import { useStore } from './use-store';

setupMockAudioContext();

const setup = (save: object = {}) => {
  localStorage.setItem('rlcd12', JSON.stringify({ plays: 5, tutorialDone: true, ...save }));
  const audio = createMockAudio() as unknown as Parameters<typeof useGameEngine>[1];
  const { result } = renderHook(() => {
    const store = useStore();
    return { store, engine: useGameEngine(store, audio) };
  });
  const game = () => {
    const g = result.current.engine.state.game;
    if (!g) throw new Error('ゲームが始まっていません');
    return g;
  };
  const press = (action: 'act' | 'down' | 'back') => act(() => result.current.engine.dispatch(action));
  /** 条件を満たすまで進める。dodging なら、障害を避けながら進める */
  const advanceUntil = (label: string, reached: () => boolean, dodging = false) => {
    for (let i = 0; i < 4000; i++) {
      if (reached()) return;
      if (dodging) dodge({ current: result.current.engine });
      act(() => { jest.advanceTimersByTime(100); });
    }
    throw new Error(`到達しませんでした: ${label}`);
  };
  /** 避難所を1つ持ち、障害を避けながら本編の最後まで進める */
  const clearMainStages = (menu: number) => {
    act(() => result.current.engine.selectAndAct(menu));
    if (menu === 1) press('act');
    game().st.sf.push(0);
    while (game().stage < game().maxStg) {
      advanceUntil('パーク選択', () => game().phase === 'perks', true);
      press('act');
    }
    advanceUntil('クリア後の選択', () => game().phase === 'cleared', true);
  };
  return { result, game, press, advanceUntil, clearMainStages };
};

const resultOf = (g: unknown) => g as { _cleared?: boolean; _bestBefore?: number; _styleBestBefore?: number; _ghostData?: string };

describe('全ステージクリア後', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('「ここで終える」を選ぶと、クリアの結果になる', () => {
    const { result, game, press, advanceUntil, clearMainStages } = setup();
    clearMainStages(0);
    press('down');
    press('act');
    advanceUntil('結果画面', () => result.current.engine.state.screen === 'R');
    expect(resultOf(game())._cleared).toBe(true);
  });

  it.each([['通常', 0], ['デイリー', 1]])('%sで EXTRA へ続けられ、避難所は無くなり、倒れてもクリアとして記録する', (_label, menu) => {
    const { result, game, press, advanceUntil, clearMainStages } = setup();
    clearMainStages(menu);

    press('act');
    expect(game().phase).toBe('perks');
    expect(game().perkChoices?.map(p => p.id)).not.toContain('narrow');
    press('act');
    expect(result.current.engine.state.announce?.title).toBe('EXTRA 1');
    expect(game().st.sf).toEqual([]);
    expect(game().curStgCfg?._dblChance).toBeGreaterThan(0);

    advanceUntil('結果画面', () => result.current.engine.state.screen === 'R');
    expect(resultOf(game())._cleared).toBe(true);
    expect(result.current.store.data.bestSt).toBe(5);
    expect(new GhostPlayer(resultOf(game())._ghostData ?? '').length).toBe(game().total);
  });

  it('EXTRA の途中で中断して終えると、ここまでの記録が残る', () => {
    const { result, game, press, advanceUntil, clearMainStages } = setup();
    clearMainStages(0);
    press('act');
    press('act');
    press('back');
    act(() => result.current.engine.selectAndAct(2));
    advanceUntil('結果画面', () => result.current.engine.state.screen === 'R');
    expect(result.current.engine.state.pause).toBeNull();
    expect(result.current.store.data.best).toBe(game().score);
  });

  it('結果には、更新する前のベストを全体と装備ごとに渡す', () => {
    const { result, game, press, advanceUntil, clearMainStages } = setup({ best: 30, styleBest: { standard: 20 } });
    clearMainStages(0);
    press('down');
    press('act');
    advanceUntil('結果画面', () => result.current.engine.state.screen === 'R');

    const { score } = game();
    expect(score).toBeGreaterThan(30);
    expect(resultOf(game())).toMatchObject({ _bestBefore: 30, _styleBestBefore: 20 });
    expect(result.current.store.data).toMatchObject({ best: score, styleBest: { standard: score } });
  });
});
