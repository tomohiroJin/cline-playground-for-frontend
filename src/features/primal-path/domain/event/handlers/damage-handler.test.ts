/**
 * damage-handler のテスト
 */
import { damageHandler } from './damage-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('damageHandler', () => {
  it('ダメージを与える', () => {
    const run = makeRun({ hp: 50 });
    const result = damageHandler.apply(run, { type: 'damage', amount: 20 }, Math.random);
    expect(result.hp).toBe(30);
  });

  it('HPが1未満にならない', () => {
    const run = makeRun({ hp: 5 });
    const result = damageHandler.apply(run, { type: 'damage', amount: 100 }, Math.random);
    expect(result.hp).toBe(1);
  });

  it('ヒントカラーが赤色を返す', () => {
    expect(damageHandler.getHintColor()).toBe('#f05050');
  });
});
