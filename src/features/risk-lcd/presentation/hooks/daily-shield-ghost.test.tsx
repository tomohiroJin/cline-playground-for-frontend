/**
 * デイリーの条件・ステージごとのシールド・共有ゴーストの統合テスト
 *
 * fake timers + renderHook で、実際のステージ進行を通して確かめる。
 */
import React from 'react';
import { act, render, renderHook } from '@testing-library/react';
import { createMockAudio, dodge, renderGameEngine, setupMockAudioContext } from '../../__tests__/test-helpers';
import { GhostRecorder } from '../../infrastructure/ghost';
import DailyScreen from '../components/DailyScreen';
import { useGameEngine } from './use-game-engine';
import { useStore } from './use-store';

setupMockAudioContext();

type Hook = ReturnType<typeof renderGameEngine>['result'];

const game = (hook: Hook) => {
  const g = hook.current.state.game;
  if (!g) throw new Error('ゲームが始まっていません');
  return g;
};

/** 条件を満たすまで進める。dodging を渡すと、障害を避けながら進める */
const advanceUntil = (label: string, reached: () => boolean, dodging?: Hook) => {
  for (let i = 0; i < 4000; i++) {
    if (reached()) return;
    if (dodging) dodge(dodging);
    act(() => { jest.advanceTimersByTime(100); });
  }
  throw new Error(`到達しませんでした: ${label}`);
};

const openDaily = (hook: Hook) => act(() => hook.current.selectAndAct(1));
const startDaily = (hook: Hook) => {
  openDaily(hook);
  act(() => hook.current.dispatch('act'));
};

/** パーク選択まで進め、index 番目を選んで次のステージの開始表示に入る */
const clearStage = (hook: Hook, choose: (ids: string[]) => number) => {
  const { stage } = game(hook);
  advanceUntil(`ST${stage + 1} のパーク選択`, () => game(hook).phase === 'perks', hook);
  const offered = (game(hook).perkChoices ?? []).map(p => p.id);
  const index = choose(offered);
  act(() => hook.current.selectAndAct(index));
  expect(game(hook).stage).toBe(stage + 1);
  return { offered, chosen: offered[index] };
};

/** デイリーを最終ステージまで進め、各ステージの条件を記録する */
const playDaily = (choose: (ids: string[]) => number, eq: string[] = ['standard']) => {
  const { result: hook, unmount } = renderGameEngine({
    data: { pts: 0, plays: 5, best: 0, bestSt: 0, sty: eq, ui: [], eq, tutorialDone: true },
  });
  startDaily(hook);

  const mods: Record<number, string | null> = {};
  const obstacles: Record<number, string[]> = {};
  const perks: string[] = [];
  const watchObstacles = () => {
    const { stage, cycle, curObs } = game(hook);
    if (cycle > 0 && curObs) (obstacles[stage] ??= [])[cycle - 1] = curObs.join('');
  };
  for (;;) {
    const { stage, maxStg } = game(hook);
    mods[stage] = hook.current.state.announce?.mod?.nm ?? null;
    if (stage >= maxStg) break;
    advanceUntil(`ST${stage + 1} のクリア`, () => {
      watchObstacles();
      return game(hook).phase === 'perks';
    }, hook);
    perks.push(clearStage(hook, choose).chosen);
  }
  unmount();
  return { mods, obstacles, perks };
};

describe('デイリー・シールド・ゴースト', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('デイリーの条件', () => {
    it.each(['2026-12-01', '2026-12-02', '2026-12-03'])(
      '%s の画面に出す修飾が、実際に各ステージで効く修飾と一致すること',
      (date) => {
        jest.setSystemTime(new Date(`${date}T12:00:00`));
        const { container, unmount } = render(<DailyScreen active dailyData={null} />);
        const shown = container.textContent ?? '';
        unmount();

        const { mods } = playDaily(() => 0);

        expect(mods[0]).toBeNull();
        for (const stage of [1, 2, 3, 4]) {
          expect(shown).toContain(`ST${stage + 1} ${mods[stage] ?? '---'}`);
        }
      },
    );

    it('選ぶパークや装備が違っても、修飾と障害の並びが同じになること', () => {
      jest.setSystemTime(new Date('2026-12-01T12:00:00'));

      const first = playDaily(() => 0);
      const last = playDaily(ids => ids.length - 1, ['highrisk']);

      expect(last.perks).not.toEqual(first.perks);
      expect(last.mods).toEqual(first.mods);
      expect(last.obstacles).toEqual(first.obstacles);
    });

    it('「狭路」を取っても取らなくても、修飾と障害の並びが変わらないこと', () => {
      const pickNarrow = (ids: string[]) => Math.max(0, ids.indexOf('narrow'));
      const avoidNarrow = (ids: string[]) => ids.findIndex(id => id !== 'narrow');
      // 12-01 からの8日のうち、「狭路」が候補に出る日で比べる
      const withNarrow = Array.from({ length: 8 }, (_, i) => `2026-12-0${i + 1}T12:00:00`).flatMap((date) => {
        jest.setSystemTime(new Date(date));
        const run = playDaily(pickNarrow);
        return run.perks.includes('narrow') ? [{ date, run }] : [];
      });

      expect(withNarrow.length).toBeGreaterThan(0);
      withNarrow.forEach(({ date, run }) => {
        jest.setSystemTime(new Date(date));
        const other = playDaily(avoidNarrow);
        expect({ mods: run.mods, obstacles: run.obstacles }).toEqual({ mods: other.mods, obstacles: other.obstacles });
      });
    });

    it('装備とアンロックが違っても、開始時の条件が同じになること', () => {
      jest.setSystemTime(new Date('2026-12-01T12:00:00'));
      const startWith = (eq: string[], ui: string[]) => {
        const { result: hook, unmount } = renderGameEngine({
          data: { pts: 0, plays: 5, best: 0, bestSt: 0, sty: eq, ui, eq, tutorialDone: true },
          hasUnlock: jest.fn((id: string) => ui.includes(id)),
        });
        startDaily(hook);
        const state = JSON.parse(JSON.stringify(game(hook)));
        advanceUntil('ST1 のパーク選択', () => game(hook).phase === 'perks', hook);
        const offered = game(hook).perkChoices?.map(p => p.id);
        unmount();
        return { state, offered };
      };

      const beginner = startWith(['standard'], []);
      const veteran = startWith(
        ['highrisk', 'reversal'],
        ['start_shield', 'perk4', 'score_base', 'stage6', 'oracle'],
      );

      expect(veteran).toEqual(beginner);
      expect(veteran.state.loadout).toEqual(['standard']);
    });

    it('「盲目の道」「狭路」を選んでも Math.random を使わないこと', () => {
      const random = jest.spyOn(Math, 'random');
      const wanted = ['blind_any', 'narrow'];
      const perks: string[] = [];
      for (let day = 1; day <= 8; day++) {
        jest.setSystemTime(new Date(`2026-12-0${day}T12:00:00`));
        perks.push(...playDaily(ids => Math.max(0, ids.findIndex(id => wanted.includes(id)))).perks);
      }

      expect(perks).toEqual(expect.arrayContaining(wanted));
      expect(random).not.toHaveBeenCalled();
    });
  });

  describe('一発逆転型の「各ST1回シールド」', () => {
    const reversal = { pts: 0, plays: 5, best: 0, bestSt: 0, sty: ['reversal'], ui: [], eq: ['reversal'], tutorialDone: true };

    it('ST1 で使い切っても、ST2 の開始時に補充されること', () => {
      // 障害が必ず左のレーンへ来るようにして、左で待って被弾する
      jest.spyOn(Math, 'random').mockReturnValue(0);
      const { result: hook } = renderGameEngine({ data: reversal });
      act(() => hook.current.selectAndAct(0));
      expect(game(hook).shields).toBe(1);
      advanceUntil('ST1 の開始', () => game(hook).cycle === 1);
      act(() => hook.current.dispatch('left'));
      advanceUntil('シールドの消費', () => game(hook).shields === 0);

      clearStage(hook, ids => ids.findIndex(id => id !== 'shield'));

      expect(game(hook).shields).toBe(1);
    });

    it('使わずに次のステージへ進んでも、2枚に増えないこと', () => {
      const { result: hook } = renderGameEngine({ data: reversal });
      act(() => hook.current.selectAndAct(0));

      clearStage(hook, ids => ids.findIndex(id => id !== 'shield'));

      expect(game(hook).shields).toBe(1);
    });
  });

  describe('共有 URL のゴースト', () => {
    const today = '2026-12-01';
    const loadGhost = (hook: Hook) => {
      const recorder = new GhostRecorder();
      recorder.record(2);
      act(() => hook.current.loadShareData({ daily: today, score: 100, build: 's:St_p:', ghost: recorder.compress() }));
      expect(hook.current.state.screen).toBe('D');
    };
    const playFirstCycle = (hook: Hook) => {
      advanceUntil('ST1 の2サイクル目', () => game(hook).cycle === 2, hook);
    };

    beforeEach(() => {
      jest.setSystemTime(new Date(`${today}T12:00:00`));
    });

    it('デイリー画面からそのまま始めると、ゴーストが出ること', () => {
      const { result: hook } = renderGameEngine();
      loadGhost(hook);

      act(() => hook.current.dispatch('act'));
      playFirstCycle(hook);

      expect(hook.current.state.ghostLane).toBe(2);
    });

    it('デイリー画面からタイトルへ戻ると、次のデイリーにゴーストが出ないこと', () => {
      const { result: hook } = renderGameEngine();
      loadGhost(hook);

      act(() => hook.current.dispatch('back'));
      startDaily(hook);
      playFirstCycle(hook);

      expect(hook.current.state.ghostLane).toBeUndefined();
    });
  });

  describe('自己ベストのゴースト', () => {
    const renderWithSave = () => {
      const audio = createMockAudio() as unknown as Parameters<typeof useGameEngine>[1];
      return renderHook(() => useGameEngine(useStore(), audio)).result;
    };

    it('2回目のデイリーでは、URL なしでも自己ベストの動きが出ること', () => {
      jest.setSystemTime(new Date('2026-12-01T12:00:00'));
      const hook = renderWithSave();

      // 1回目: 最初のサイクルを左のレーンで受け、あとは動かずに終わる
      startDaily(hook);
      advanceUntil('1サイクル目', () => game(hook).cycle === 1);
      act(() => hook.current.dispatch('left'));
      advanceUntil('結果画面', () => hook.current.state.screen === 'R');
      expect(hook.current.state.ghostLane).toBeUndefined();
      act(() => hook.current.dispatch('act'));

      // 2回目: 判定が終わるたびに、1回目の同じサイクルの位置が出る
      startDaily(hook);
      advanceUntil('1サイクル目', () => game(hook).cycle === 1);
      expect(hook.current.state.ghostLane).toBeUndefined();
      advanceUntil('2サイクル目', () => game(hook).cycle === 2, hook);
      expect(hook.current.state.ghostLane).toBe(0);
    });

    it('記録が終わったサイクルより先では、ゴーストを消すこと', () => {
      jest.setSystemTime(new Date('2026-12-01T12:00:00'));
      const recorder = new GhostRecorder();
      recorder.record(2);
      localStorage.setItem('rlcd12', JSON.stringify({
        plays: 1,
        daily: { date: '2026-12-01', played: true, bestScore: 10, firstPlayRewarded: true, ghost: recorder.compress() },
      }));
      const hook = renderWithSave();

      startDaily(hook);
      advanceUntil('2サイクル目', () => game(hook).cycle === 2, hook);
      expect(hook.current.state.ghostLane).toBe(2);
      advanceUntil('3サイクル目', () => game(hook).cycle === 3, hook);
      expect(hook.current.state.ghostLane).toBeUndefined();
    });
  });
});
