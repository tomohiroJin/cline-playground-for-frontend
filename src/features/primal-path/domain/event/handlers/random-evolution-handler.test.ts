/**
 * random-evolution-handler のテスト
 */
import { randomEvolutionHandler } from './random-evolution-handler';
import { makeRun } from '../../../__tests__/test-helpers';

describe('randomEvolutionHandler', () => {
  it('進化を追加する', () => {
    const run = makeRun({ evs: [] });
    const result = randomEvolutionHandler.apply(run, { type: 'random_evolution' }, () => 0);
    expect(result.evs.length).toBeGreaterThanOrEqual(1);
  });

  it('ヒントカラーが紫色を返す', () => {
    expect(randomEvolutionHandler.getHintColor()).toBe('#c060f0');
  });

  it('進化名つきの結果メッセージを生成する', () => {
    const result = randomEvolutionHandler.formatResult({ type: 'random_evolution' }, undefined, 'テスト進化');
    expect(result.text).toContain('テスト進化');
  });
});
