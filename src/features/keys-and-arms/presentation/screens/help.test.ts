/**
 * KEYS & ARMS — ヘルプ画面テスト
 */
import { createTestEngine } from '../../__tests__/helpers/test-engine';
import type { TestEngine } from '../../__tests__/helpers/test-engine';

/** タイトルからヘルプ画面を開いた状態のエンジンを返す */
function openHelp(): TestEngine {
  const engine = createTestEngine();
  engine.pressKeyAndTick('ArrowUp');
  return engine;
}

describe('ヘルプ画面', () => {
  it('タイトル画面で↑キーでヘルプに遷移する', () => {
    const engine = createTestEngine();
    engine.game.helpPage = 2;

    engine.pressKeyAndTick('ArrowUp');

    expect(engine.game.state).toBe('help');
    expect(engine.game.helpPage).toBe(0);
  });

  it('←→でページ切替する', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('ArrowRight');
    expect(engine.game.helpPage).toBe(1);

    engine.pressKeyAndTick('ArrowRight');
    expect(engine.game.helpPage).toBe(2);

    engine.pressKeyAndTick('ArrowLeft');
    expect(engine.game.helpPage).toBe(1);
  });

  it('ページ範囲外には移動しない', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('ArrowLeft');
    expect(engine.game.helpPage).toBe(0);

    engine.game.helpPage = 2;
    engine.pressKeyAndTick('ArrowRight');
    expect(engine.game.helpPage).toBe(2);
  });

  it('Zでタイトルに戻る', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('z');

    expect(engine.game.state).toBe('title');
  });

  it('ESCではリセット確認が開き、アクションキーでタイトルに戻る', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('Escape');
    expect(engine.game.state).toBe('help');
    expect(engine.game.resetConfirm).toBe(90);

    engine.pressKeyAndTick('z');
    expect(engine.game.state).toBe('title');
    expect(engine.game.resetConfirm).toBe(0);
  });
});
