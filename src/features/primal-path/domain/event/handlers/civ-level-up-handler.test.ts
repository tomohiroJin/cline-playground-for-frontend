/**
 * civ-level-up-handler のテスト
 */
import { civLevelUpHandler } from './civ-level-up-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('civLevelUpHandler', () => {
  it('tech文明レベルを上げる', () => {
    const run = makeRun({ cT: 2 });
    const result = civLevelUpHandler.apply(run, { type: 'civ_level_up', civType: 'tech' }, Math.random);
    expect(result.cT).toBe(3);
  });

  it('dominant指定で最も高い文明レベルを上げる', () => {
    const run = makeRun({ cT: 3, cL: 1, cR: 1 });
    const result = civLevelUpHandler.apply(run, { type: 'civ_level_up', civType: 'dominant' }, Math.random);
    expect(result.cT).toBe(4);
  });

  it('ヒントカラーが黄色を返す', () => {
    expect(civLevelUpHandler.getHintColor()).toBe('#f0c040');
  });
});
