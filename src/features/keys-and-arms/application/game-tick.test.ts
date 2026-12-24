/**
 * KEYS & ARMS — ポーズ機能テスト
 */
import { createTestEngine } from '../__tests__/helpers/test-engine';

describe('ポーズ機能', () => {
  it('Pキーでポーズ状態がトグルする', () => {
    const engine = createTestEngine();
    engine.startGame();

    engine.pressKeyAndTick('p');
    expect(engine.game.paused).toBe(true);

    engine.pressKeyAndTick('p');
    expect(engine.game.paused).toBe(false);
  });

  it('ポーズ中はステージもビートも進まない', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.pressKeyAndTick('p');
    const { beatCtr, beatNum } = engine.game;
    const idleBefore = engine.game.cav.idleT;

    engine.advanceTicks(50);

    expect(engine.game.beatCtr).toBe(beatCtr);
    expect(engine.game.beatNum).toBe(beatNum);
    expect(engine.game.cav.idleT).toBe(idleBefore);
  });

  it('ポーズ中にESCでリセット確認に遷移する', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.pressKeyAndTick('p');

    engine.pressKeyAndTick('Escape');

    expect(engine.game.paused).toBe(false);
    expect(engine.game.resetConfirm).toBe(90);
  });

  it.each(['title', 'help', 'over', 'ending1', 'trueEnd'] as const)('%s 画面ではPキーが無効', (screen) => {
    const engine = createTestEngine();
    engine.game.state = screen;

    engine.pressKeyAndTick('p');

    expect(engine.game.state).toBe(screen);
    expect(engine.game.paused).toBe(false);
  });
});
