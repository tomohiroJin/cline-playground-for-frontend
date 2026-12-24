import { OBSTACLE_TYPE, RAMP_TYPE } from '../constants';
import { createObstacle } from './obstacle';
import { createRamp } from './ramp';

describe('createRamp', () => {
  it('ランプを正しく生成する', () => {
    // Arrange
    const obs = [
      createObstacle(OBSTACLE_TYPE.ROCK, 0.5),
    ];

    // Act
    const ramp = createRamp(1, obs, RAMP_TYPE.NORMAL, false);

    // Assert
    expect(ramp).toEqual({
      dir: 1,
      obs,
      type: RAMP_TYPE.NORMAL,
      isGoal: false,
    });
  });

  it('ゴールランプを生成できる', () => {
    // Arrange & Act
    const ramp = createRamp(-1, [], RAMP_TYPE.STEEP, true);

    // Assert
    expect(ramp.isGoal).toBe(true);
    expect(ramp.dir).toBe(-1);
    expect(ramp.type).toBe(RAMP_TYPE.STEEP);
  });
});
