/**
 * add-ally-handler のテスト
 */
import { addAllyHandler } from './add-ally-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('addAllyHandler', () => {
  it('仲間を追加する', () => {
    const run = makeRun({ al: [], mxA: 3, cT: 2, cL: 1, cR: 0 });
    const result = addAllyHandler.apply(run, { type: 'add_ally', allyTemplate: 'test' }, () => 0);
    expect(result.al.length).toBe(1);
  });

  it('最大人数の場合は追加しない', () => {
    const allies = [
      { n: 'A', hp: 10, mhp: 10, atk: 5, t: 'tech' as const, a: 1, h: 0, tk: 0 },
      { n: 'B', hp: 10, mhp: 10, atk: 5, t: 'tech' as const, a: 1, h: 0, tk: 0 },
      { n: 'C', hp: 10, mhp: 10, atk: 5, t: 'tech' as const, a: 1, h: 0, tk: 0 },
    ];
    const run = makeRun({ al: allies, mxA: 3 });
    const result = addAllyHandler.apply(run, { type: 'add_ally', allyTemplate: 'test' }, () => 0);
    expect(result.al.length).toBe(3);
  });

  it('ヒントカラーが青色を返す', () => {
    expect(addAllyHandler.getHintColor()).toBe('#50a0e0');
  });
});
