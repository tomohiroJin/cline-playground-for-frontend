/** 結果画面に渡す「倒れた瞬間」が、実際の盤面と一致することを確かめる */
import { act } from '@testing-library/react';
import { renderGameEngine, setupMockAudioContext } from '../../__tests__/test-helpers';
import { LANES, MODS } from '../../domain/game-config';
import { SeededRand } from '../../domain/seeded-random';

setupMockAudioContext();

describe('倒れた瞬間の記録と実際の判定', () => {
  beforeEach(() => jest.useFakeTimers());

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([null, ...MODS].flatMap((mod, i) => [1, 2, 3].map((seed): [string, number, number] => [mod?.nm ?? '修飾なし', i, seed])))(
    '%s（修飾 %i・種 %i）: 倍率・予告の段数・落ちたレーンが、倒れたサイクルの表示と一致する',
    (_mod, modIndex, seed) => {
      const rng = new SeededRand(seed);
      jest.spyOn(Math, 'random').mockImplementation(() => rng.random());
      const { result: hook } = renderGameEngine({
        data: { pts: 0, plays: 5, best: 0, bestSt: 5, sty: ['standard'], ui: [], eq: ['standard'], tutorialDone: true },
      });
      act(() => hook.current.selectAndAct(2));
      act(() => hook.current.dispatch('up'));
      for (let i = 0; i < modIndex; i++) act(() => hook.current.dispatch('right'));
      act(() => hook.current.dispatch('up'));
      act(() => hook.current.dispatch('left'));
      act(() => hook.current.selectAndAct(2));

      // 動かずに待ち、倒れる直前の表示を控える
      let shown: { mult: number; forecast: number; shelterLeft: number }[] = [];
      for (let i = 0; i < 2000 && hook.current.state.game?.alive; i++) {
        shown = LANES.map(l => hook.current.getLaneInfo(l));
        act(() => { jest.advanceTimersByTime(50); });
      }

      const g = hook.current.state.game;
      expect(g?.alive).toBe(false);
      expect(g?.defeat).toEqual({
        lane: g?.lane,
        lanes: LANES.map(l => ({ ...shown[l], fell: hook.current.state.segments[l].includes('impact') })),
      });
      expect(g?.defeat?.lanes[g.lane].fell).toBe(true);
    },
  );
});
