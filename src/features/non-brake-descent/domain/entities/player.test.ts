import { createPlayer } from './player';

describe('createPlayer', () => {
  it('デフォルト値でプレイヤーを生成する', () => {
    // Arrange & Act
    const player = createPlayer();

    // Assert
    expect(player).toEqual({
      x: 60,
      y: 0,
      ramp: 0,
      vx: 0,
      vy: 0,
      jumping: false,
      jumpCD: 0,
      jumpBuffer: 0,
      onGround: true,
    });
  });
});
