import { ObstacleType, RampType } from '../constants';
import { createObstacle } from './obstacle';
import { createRamp } from './ramp';

describe('createRamp', () => {
  it('ランプを正しく生成する', () => {
    // Arrange
    const obs = [
      createObstacle(ObstacleType.ROCK, 0.5),
    ];

    // Act
    const ramp = createRamp(1, obs, RampType.NORMAL, false);

    // Assert
    expect(ramp).toEqual({
      dir: 1,
      obs,
      type: RampType.NORMAL,
      isGoal: false,
    });
  });

  it('ゴールランプを生成できる', () => {
    // Arrange & Act
    const ramp = createRamp(-1, [], RampType.STEEP, true);

    // Assert
    expect(ramp.isGoal).toBe(true);
    expect(ramp.dir).toBe(-1);
    expect(ramp.type).toBe(RampType.STEEP);
  });
});
