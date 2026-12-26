import { applyVictory, fragmentsOnWin, victoryReward } from './reward-service';
import { unlockedLegacies } from './legacy-service';
import { DIFFICULTY } from '../constants/difficulty-defs';
import { ECHO_FRAGMENTS } from '../constants/echo-fragment-defs';
import { createMetaState } from '../models/meta-state';

const difficulty = (id: string) => DIFFICULTY.find(d => d.id === id)!;
const input = (over = {}) => ({ ending: { id: 'standard', bonusKp: 1 }, difficulty: difficulty('easy'), pressure: 0, revenants: 0, ...over });

describe('fragmentsOnWin', () => {
  it('難しいほど、圧が高いほど増える', () => {
    expect((['easy', 'normal', 'hard', 'abyss'] as const).map(id => fragmentsOnWin(id, 0))).toEqual([1, 2, 3, 4]);
    expect([0, 1, 2, 5, 6].map(p => fragmentsOnWin('easy', p))).toEqual([1, 1, 2, 3, 4]);
  });
});

describe('victoryReward', () => {
  it('知見は、基礎・結末・圧・亡霊の合計になる', () => {
    const r = victoryReward(createMetaState(), input({ difficulty: difficulty('abyss'), pressure: 2, revenants: 1 }));
    expect(r.kpParts).toEqual({ base: 8, ending: 1, pressure: 4, revenants: 1 });
    expect(r.kp).toBe(14);
  });

  it('初めての結末では断片が2つ増える', () => {
    const seen = createMetaState({ echoDepth: 6, endings: ['standard'] });
    const unseen = createMetaState({ echoDepth: 6 });
    expect(victoryReward(seen, input()).fragments).toHaveLength(1);
    expect(victoryReward(unseen, input()).fragments).toHaveLength(3);
  });

  it('解禁済みの未収集が足りなければ、ある分だけ渡し、重複しない', () => {
    const all = ECHO_FRAGMENTS.map(f => f.id);
    const meta = createMetaState({ echoDepth: 6, fragments: all.slice(1) });
    expect(victoryReward(meta, input({ difficulty: difficulty('abyss') })).fragments).toEqual([all[0]]);
  });
});

describe('applyVictory', () => {
  it('既にある記録は残し、同じ結末や難易度を重ねない', () => {
    const meta = createMetaState({ kp: 5, escapes: 2, echoDepth: 2, endings: ['standard'], clearedDifficulties: ['easy'], fragments: ['f_lian_1'], maxPressureCleared: 3 });
    const next = applyVictory(meta, input());
    expect(next).toMatchObject({ kp: 8, escapes: 3, echoDepth: 3, endings: ['standard'], clearedDifficulties: ['easy'], maxPressureCleared: 3 });
    expect(next.fragments.slice(0, 1)).toEqual(['f_lian_1']);
  });

  it('探索者だけでも、5回の生還までに最初の継承が解禁される', () => {
    let meta = createMetaState();
    for (let i = 0; i < 5; i++) meta = { ...meta, ...applyVictory(meta, input()) };
    expect(unlockedLegacies(meta.fragments).length).toBeGreaterThanOrEqual(1);
  });
});
