/**
 * bone-change-handler のテスト
 */
import { boneChangeHandler } from './bone-change-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('boneChangeHandler', () => {
  it('骨を増やす', () => {
    const run = makeRun({ bE: 10 });
    const result = boneChangeHandler.apply(run, { type: 'bone_change', amount: 5 }, Math.random);
    expect(result.bE).toBe(15);
  });

  it('ヒントカラーが茶色を返す', () => {
    expect(boneChangeHandler.getHintColor()).toBe('#c0a040');
  });
});
