import { createInitialGameState } from './game-state';

describe('createInitialGameState', () => {
  it('初期画面状態が title である', () => {
    // Arrange
    const kd: Record<string, boolean> = {};
    const jp: Record<string, boolean> = {};

    // Act
    const game = createInitialGameState(kd, jp, 0);

    // Assert
    expect(game.state).toBe('title');
  });

  it('初期HPが3である', () => {
    // Arrange
    const kd: Record<string, boolean> = {};
    const jp: Record<string, boolean> = {};

    // Act
    const game = createInitialGameState(kd, jp, 0);

    // Assert
    expect(game.hp).toBe(3);
    expect(game.maxHp).toBe(3);
  });

  it('入力オブジェクトが共有される', () => {
    // Arrange
    const kd: Record<string, boolean> = {};
    const jp: Record<string, boolean> = {};

    // Act
    const game = createInitialGameState(kd, jp, 0);

    // Assert
    expect(game.kd).toBe(kd);
    expect(game.jp).toBe(jp);
  });

  it('初期スコアが0である', () => {
    // Arrange
    const kd: Record<string, boolean> = {};
    const jp: Record<string, boolean> = {};

    // Act
    const game = createInitialGameState(kd, jp, 0);

    // Assert
    expect(game.score).toBe(0);
    expect(game.dispScore).toBe(0);
  });

  it('初期ループが1である', () => {
    // Arrange
    const kd: Record<string, boolean> = {};
    const jp: Record<string, boolean> = {};

    // Act
    const game = createInitialGameState(kd, jp, 0);

    // Assert
    expect(game.loop).toBe(1);
  });

  it('ハイスコアが引数で注入される', () => {
    // Arrange
    const kd: Record<string, boolean> = {};
    const jp: Record<string, boolean> = {};

    // Act
    const game = createInitialGameState(kd, jp, 5000);

    // Assert
    expect(game.hi).toBe(5000);
  });
});
