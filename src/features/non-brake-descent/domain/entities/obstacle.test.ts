import { OBSTACLE_TYPE } from '../constants';
import { createObstacle } from './obstacle';

describe('createObstacle', () => {
  it('指定した種類と位置で障害物を生成する', () => {
    // Arrange & Act
    const obstacle = createObstacle(OBSTACLE_TYPE.ROCK, 0.5);

    // Assert
    expect(obstacle).toEqual({
      t: OBSTACLE_TYPE.ROCK,
      pos: 0.5,
      passed: false,
    });
  });

  it('追加プロパティを付与できる', () => {
    // Arrange & Act
    const obstacle = createObstacle(OBSTACLE_TYPE.ENEMY, 0.3, {
      phase: 1.0,
      moveDir: -1,
    });

    // Assert
    expect(obstacle.t).toBe(OBSTACLE_TYPE.ENEMY);
    expect(obstacle.phase).toBe(1.0);
    expect(obstacle.moveDir).toBe(-1);
  });
});
