/**
 * heal-handler のテスト
 */
import { healHandler } from './heal-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('healHandler', () => {
  it('HPを回復する', () => {
    const run = makeRun({ hp: 50, mhp: 100 });
    const result = healHandler.apply(run, { type: 'heal', amount: 30 }, Math.random);
    expect(result.hp).toBe(80);
  });

  it('HPが最大HPを超えない', () => {
    const run = makeRun({ hp: 90, mhp: 100 });
    const result = healHandler.apply(run, { type: 'heal', amount: 30 }, Math.random);
    expect(result.hp).toBe(100);
  });

  it('ヒントカラーが緑色を返す', () => {
    expect(healHandler.getHintColor()).toBe('#50e090');
  });

  it('結果メッセージにHP回復を含む', () => {
    const result = healHandler.formatResult({ type: 'heal', amount: 30 });
    expect(result.text).toContain('30');
    expect(result.text).toContain('回復');
  });
});
