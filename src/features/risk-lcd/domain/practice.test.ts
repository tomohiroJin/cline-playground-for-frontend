import { MODS, STG } from './game-config';
import { DEFAULT_PRACTICE, cyclePracticeMod, cyclePracticeStage, practiceStageCount } from './practice';

describe('練習の設定', () => {
  it.each([
    ['未プレイ', 0, 1],
    ['ST4 まで到達', 4, 4],
    ['表の範囲を超えた記録', 12, STG.length],
  ])('%sなら、選べるステージの数は %i → %i', (_label, bestStage, count) => {
    expect(practiceStageCount(bestStage)).toBe(count);
  });

  it('到達したステージの中だけを回る', () => {
    const next = cyclePracticeStage({ stage: 1, mod: null }, 1, 3);
    expect(next.stage).toBe(2);
    expect(cyclePracticeStage(next, 1, 3).stage).toBe(0);
    expect(cyclePracticeStage(DEFAULT_PRACTICE, -1, 3).stage).toBe(2);
  });

  it('修飾は「なし」を含めて一巡する', () => {
    let setup = DEFAULT_PRACTICE;
    const seen = MODS.map(() => (setup = cyclePracticeMod(setup, 1)).mod);
    expect(seen).toEqual(MODS);
    expect(cyclePracticeMod(setup, 1).mod).toBeNull();
    expect(cyclePracticeMod(DEFAULT_PRACTICE, -1).mod).toBe(MODS[MODS.length - 1]);
  });
});
