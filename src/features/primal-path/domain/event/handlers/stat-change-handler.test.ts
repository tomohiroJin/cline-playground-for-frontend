/**
 * stat-change-handler のテスト
 */
import { statChangeHandler } from './stat-change-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('statChangeHandler', () => {
  it('ATKを増加させる', () => {
    const run = makeRun({ atk: 10 });
    const result = statChangeHandler.apply(run, { type: 'stat_change', stat: 'atk', value: 5 }, Math.random);
    expect(result.atk).toBe(15);
  });

  it('最大HPを増加させる', () => {
    const run = makeRun({ mhp: 100 });
    const result = statChangeHandler.apply(run, { type: 'stat_change', stat: 'hp', value: 20 }, Math.random);
    expect(result.mhp).toBe(120);
  });

  it('DEFを増加させる', () => {
    const run = makeRun({ def: 5 });
    const result = statChangeHandler.apply(run, { type: 'stat_change', stat: 'def', value: 3 }, Math.random);
    expect(result.def).toBe(8);
  });

  it('ヒントカラーが黄色を返す', () => {
    expect(statChangeHandler.getHintColor()).toBe('#f0c040');
  });

  it('ヒントアイコンが📈を返す', () => {
    expect(statChangeHandler.getHintIcon()).toBe('📈');
  });

  it('結果メッセージを正しくフォーマットする', () => {
    const result = statChangeHandler.formatResult({ type: 'stat_change', stat: 'atk', value: 5 });
    expect(result.icon).toBe('💪');
    expect(result.text).toContain('ATK');
    expect(result.text).toContain('+5');
  });
});
