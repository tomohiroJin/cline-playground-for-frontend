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
    engine.G.helpPage = 2;

    engine.pressKeyAndTick('ArrowUp');

    expect(engine.G.state).toBe('help');
    expect(engine.G.helpPage).toBe(0);
  });

  it('←→でページ切替する', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('ArrowRight');
    expect(engine.G.helpPage).toBe(1);

    engine.pressKeyAndTick('ArrowRight');
    expect(engine.G.helpPage).toBe(2);

    engine.pressKeyAndTick('ArrowLeft');
    expect(engine.G.helpPage).toBe(1);
  });

  it('ページ範囲外には移動しない', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('ArrowLeft');
    expect(engine.G.helpPage).toBe(0);

    engine.G.helpPage = 2;
    engine.pressKeyAndTick('ArrowRight');
    expect(engine.G.helpPage).toBe(2);
  });

  it('Zでタイトルに戻る', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('z');

    expect(engine.G.state).toBe('title');
  });

  it('ESCではリセット確認が開き、アクションキーでタイトルに戻る', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('Escape');
    expect(engine.G.state).toBe('help');
    expect(engine.G.resetConfirm).toBe(90);

    engine.pressKeyAndTick('z');
    expect(engine.G.state).toBe('title');
    expect(engine.G.resetConfirm).toBe(0);
  });
});
