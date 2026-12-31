/**
 * 予告の段数の表示（開始時・レーンの見出し）と、実際に最初に光る行が一致することを、
 * 実際のステージ進行を通して確かめる
 */
import { act } from '@testing-library/react';
import { dodge, renderGameEngine, setupMockAudioContext } from '../../__tests__/test-helpers';
import { LANES, MODS, PERKS, ROWS, STY_KEYS } from '../../domain/game-config';
import { rollStageModifier } from '../../domain/daily-rng';
import { SeededRand } from '../../domain/seeded-random';
import type { GameState, ModDef, PerkDef } from '../../domain/types';

jest.mock('../../domain/daily-rng', () => ({
  ...jest.requireActual('../../domain/daily-rng'),
  rollStageModifier: jest.fn(() => null),
}));

setupMockAudioContext();

type Hook = ReturnType<typeof renderGameEngine>['result'];

const TICK_MS = 25;
/** どの場合でも、ステージの間に全レーンへ障害が来る乱数の種 */
const SEED = 1;
const modLabel = (mod: ModDef | null) => mod?.nm ?? '修飾なし';
const ALL_MODS: (ModDef | null)[] = [null, ...MODS];

const game = (hook: Hook): GameState => {
  const g = hook.current.state.game;
  if (!g) throw new Error('ゲームが始まっていません');
  return g;
};

const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

/** 開始時の表示「予告 L:8段 / C:4段 / R:2段」から、レーンごとの段数を読む */
const announcedSteps = (hook: Hook) =>
  [...(hook.current.state.announce?.forecast ?? '').matchAll(/[LCR]:(\d)段/g)].map(m => Number(m[1]));

/** 障害か「SAFE?」が出ている行のうち、一番上。避難所の下地は含めない */
const firstLitRow = (hook: Hook, lane: number) =>
  hook.current.state.segments[lane].findIndex(s => s !== null && s !== 'shield');

/** 避けながら進め、全レーンについて、実際に光った段数を集める */
const observeSteps = (hook: Hook): number[] => {
  const seen = new Map<number, number>();
  for (let i = 0; i < 4000 && seen.size < LANES.length; i++) {
    advance(TICK_MS);
    if (game(hook).phase !== 'warn') continue;
    dodge(hook);
    // 判定の直前は全部の行が埋まるので、数えない（空いたレーンに SAFE が出る）
    if (hook.current.state.segments.flat().includes('safe')) continue;
    for (const lane of LANES) {
      const row = firstLitRow(hook, lane);
      if (row >= 0) seen.set(lane, Math.max(seen.get(lane) ?? 0, ROWS - row));
    }
  }
  return LANES.map(lane => seen.get(lane) ?? 0);
};

const expectForecastMatches = (hook: Hook) => {
  const announced = announcedSteps(hook);
  const headers = LANES.map(lane => hook.current.getLaneInfo(lane).forecast);
  const observed = observeSteps(hook);
  expect(observed).not.toContain(0);
  expect({ announced, headers }).toEqual({ announced: observed, headers: observed });
};

describe('予告の段数の表示と、最初に光る行', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    const rng = new SeededRand(SEED);
    jest.spyOn(Math, 'random').mockImplementation(() => rng.random());
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('スタイルと修飾（「SAFE?」が出る ST5 の練習）', () => {
    const cases = STY_KEYS.flatMap(style => ALL_MODS.map((mod, i): [string, string, number] => [style, modLabel(mod), i]));

    it.each(cases)('%s・%s: 全レーンで一致する', (style, _mod, modIndex) => {
      const { result: hook } = renderGameEngine({
        data: { pts: 0, plays: 5, best: 0, bestSt: 5, sty: [style], ui: [], eq: [style], tutorialDone: true },
      });
      act(() => hook.current.selectAndAct(2));
      act(() => hook.current.dispatch('up'));
      for (let i = 0; i < modIndex; i++) act(() => hook.current.dispatch('right'));
      act(() => hook.current.dispatch('up'));
      act(() => hook.current.dispatch('left'));
      act(() => hook.current.selectAndAct(2));

      expect(game(hook).stage).toBe(4);
      expectForecastMatches(hook);
    });
  });

  describe('予告を変えるパークと修飾（ST2）', () => {
    const perk = (id: string) => PERKS.find(p => p.id === id) as PerkDef;
    const blind = (lane: number): PerkDef => ({ ...perk('blind_any'), fn: g => perk('blind_any').fn(g, { int: () => lane, pick: a => a[0] }) });
    const twice = (p: PerkDef): PerkDef => ({ ...p, fn: (g, rng) => { p.fn(g, rng); p.fn(g, rng); } });
    const perks: [string, PerkDef][] = [
      ['鷹の目×2', twice(perk('vis_up'))],
      ['ギャンブラー', perk('gamble')],
      ['狭路', perk('narrow')],
      ...LANES.map((lane): [string, PerkDef] => [`盲目の道（レーン${lane}）`, blind(lane)]),
    ];
    const cases = perks.flatMap(([name, def]) => ALL_MODS.map((mod): [string, string, PerkDef, ModDef | null] => [name, modLabel(mod), def, mod]));

    it.each(cases)('%s・%s: 全レーンで一致する', (_name, _mod, def, mod) => {
      const { result: hook } = renderGameEngine();
      act(() => hook.current.selectAndAct(0));
      for (let i = 0; i < 2000 && game(hook).phase !== 'perks'; i++) {
        advance(50);
        dodge(hook);
      }
      // 選択肢の先頭を、確かめたいパークに差し替える
      game(hook).perkChoices?.splice(0, 1, def);
      jest.mocked(rollStageModifier).mockReturnValueOnce(mod);
      act(() => hook.current.selectAndAct(0));

      expect(hook.current.state.announce?.mod ?? null).toBe(mod);
      expectForecastMatches(hook);
    });
  });
});
