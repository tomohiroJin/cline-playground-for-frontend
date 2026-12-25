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

  it('ESCでは確認を挟まずタイトルに戻る（画面の案内どおり）', () => {
    const engine = openHelp();

    engine.pressKeyAndTick('Escape');

    expect(engine.game.state).toBe('title');
    expect(engine.game.resetConfirm).toBe(0);
  });

  /** 指定したページの文字 */
  const pageText = (page: number): string => {
    const engine = openHelp();
    engine.game.helpPage = page;
    engine.game.tick = 18; // 点滅する案内が出ている時刻
    return engine.drawTexts().join('\n');
  };

  it('草原のページに、スウィープ・ガードの回数・シールドの持ち越しが書かれている', () => {
    const text = pageText(1);
    expect(text).toMatch(/COMBO 4[\s\S]*SWEEPS ALL 3 LANES/);
    expect(text).toMatch(/GUARD.*3 PER STAGE/);
    expect(text).toMatch(/5 KILLS[\s\S]*\+1 SHIELD FOR THE CASTLE/);
  });

  it('城のページに、シールドの増やし方が書かれている', () => {
    expect(pageText(2)).toMatch(/PRAIRIE KILLS ADD SHIELDS/);
  });

  it.each([0, 1, 2])('アクションキーを、画面のボタン名（ACT）でも案内する（%dページ目）', page => {
    expect(pageText(page)).toContain('Z/ACT');
  });
});
