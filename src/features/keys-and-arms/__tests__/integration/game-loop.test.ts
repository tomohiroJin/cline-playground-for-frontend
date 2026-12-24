/**
 * KEYS & ARMS — ゲームループ統合テスト
 *
 * ステージ間遷移・ループ進行・ハイスコア保存を検証する。
 */
import { createTestEngine } from '../helpers/test-engine';

describe('ゲームループ統合テスト', () => {
  it('ゲーム開始時はループ1で洞窟ステージから始まる', () => {
    // Arrange
    const engine = createTestEngine();

    // Act
    engine.startGame();

    // Assert
    expect(engine.game.loop).toBe(1);
    expect(engine.game.state).toBe('cave');
    expect(engine.game.score).toBe(0);
  });

  it('タイトル画面で↑キーを押すとヘルプに遷移する', () => {
    // Arrange
    const engine = createTestEngine();

    // Act
    engine.pressKeyAndTick('ArrowUp');

    // Assert
    expect(engine.game.state).toBe('help');
    expect(engine.game.helpPage).toBe(0);
  });

  it('ポーズ中にESCでリセット確認に遷移する', () => {
    // Arrange
    const engine = createTestEngine();
    engine.startGame();

    // Act — ポーズ → ESC
    engine.pressKeyAndTick('p');
    expect(engine.game.paused).toBe(true);

    engine.pressKeyAndTick('Escape');

    // Assert
    expect(engine.game.paused).toBe(false);
    expect(engine.game.resetConfirm).toBe(90);
  });

  it('リセット確認中にアクションキーでタイトルに戻る', () => {
    // Arrange
    const engine = createTestEngine();
    engine.startGame();
    engine.game.score = 100;
    engine.game.resetConfirm = 90;

    // Act
    engine.pressKeyAndTick('z');

    // Assert
    expect(engine.game.state).toBe('title');
    expect(engine.game.resetConfirm).toBe(0);
  });

  it('ハイスコアがストレージに保存される', () => {
    // Arrange
    const engine = createTestEngine();
    engine.startGame();
    engine.game.score = 500;
    engine.game.hi = 0;
    engine.game.resetConfirm = 90;

    // Act — リセット確認でタイトルに戻る（ハイスコア保存トリガー）
    engine.pressKeyAndTick('z');

    // Assert
    expect(engine.game.hi).toBe(500);
    expect(engine.storage.getHighScore()).toBe(500);
  });

  it('ヒットストップ中はゲームティックがスキップされる', () => {
    // Arrange
    const engine = createTestEngine();
    engine.startGame();
    engine.game.hitStop = 3;
    const cavPosBefore = engine.game.cav.pos;

    // Act
    engine.advanceTicks(3);

    // Assert — ヒットストップ消化後もステージ位置は変わらない
    expect(engine.game.hitStop).toBe(0);
    expect(engine.game.cav.pos).toBe(cavPosBefore);
  });

  it('初期ハイスコアがストレージから読み込まれる', () => {
    // Arrange & Act
    const engine = createTestEngine({ initialHighScore: 1000 });

    // Assert
    expect(engine.game.hi).toBe(1000);
  });
});
