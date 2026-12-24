/**
 * nothing-handler のテスト
 */
import { nothingHandler } from './nothing-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('nothingHandler', () => {
  it('何も変更しない', () => {
    const run = makeRun({ hp: 50 });
    const result = nothingHandler.apply(run, { type: 'nothing' }, Math.random);
    expect(result.hp).toBe(50);
  });

  it('ヒントカラーが灰色を返す', () => {
    expect(nothingHandler.getHintColor()).toBe('#606060');
  });
});
