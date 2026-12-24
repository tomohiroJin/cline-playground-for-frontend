/**
 * チュートリアル完了の保存のテスト
 */
import { isTutorialCompleted, markTutorialCompleted } from './tutorial-storage';

describe('チュートリアル完了の保存', () => {
  beforeEach(() => localStorage.clear());

  it('初回は未完了', () => {
    expect(isTutorialCompleted()).toBe(false);
  });

  it('完了を記録すると完了済みになる', () => {
    markTutorialCompleted();
    expect(isTutorialCompleted()).toBe(true);
    expect(localStorage.getItem('air_hockey_tutorial_completed')).toBe('true');
  });
});
