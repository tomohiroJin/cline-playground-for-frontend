/**
 * KEYS & ARMS — ポーズ機能テスト
 */
import { createTestEngine } from '../__tests__/helpers/test-engine';

describe('ポーズ機能', () => {
  it('Pキーでポーズ状態がトグルする', () => {
    const engine = createTestEngine();
    engine.startGame();

    engine.pressKeyAndTick('p');
    expect(engine.G.paused).toBe(true);

    engine.pressKeyAndTick('p');
    expect(engine.G.paused).toBe(false);
  });

  it('ポーズ中はステージもビートも進まない', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.pressKeyAndTick('p');
    const { beatCtr, beatNum } = engine.G;
    const idleBefore = engine.G.cav.idleT;

    engine.advanceTicks(50);

    expect(engine.G.beatCtr).toBe(beatCtr);
    expect(engine.G.beatNum).toBe(beatNum);
    expect(engine.G.cav.idleT).toBe(idleBefore);
  });

  it('ポーズ中にESCでリセット確認に遷移する', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.pressKeyAndTick('p');

    engine.pressKeyAndTick('Escape');

    expect(engine.G.paused).toBe(false);
    expect(engine.G.resetConfirm).toBe(90);
  });

  it.each(['title', 'help', 'over', 'ending1', 'trueEnd'] as const)('%s 画面ではPキーが無効', (screen) => {
    const engine = createTestEngine();
    engine.G.state = screen;

    engine.pressKeyAndTick('p');

    expect(engine.G.state).toBe(screen);
    expect(engine.G.paused).toBe(false);
  });
});
