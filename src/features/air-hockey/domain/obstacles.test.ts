import { getObstacleRadius, respawnObstacles } from './obstacles';

describe('壊せる障害物', () => {
  it('傷つくほど当たり判定が小さくなり、壊せない障害物は変わらない', () => {
    const obstacle = { x: 0, y: 0, r: 20 };
    expect(getObstacleRadius(obstacle, undefined)).toBe(20);
    expect(getObstacleRadius(obstacle, { hp: 2, maxHp: 4, destroyed: false, destroyedAt: 0 })).toBe(15);
  });

  it('壊れてから時間がたつと、元に戻る', () => {
    const state = { hp: 0, maxHp: 3, destroyed: true, destroyedAt: 1000 };
    respawnObstacles([state], 5999, 5000);
    expect(state.destroyed).toBe(true);
    respawnObstacles([state], 6000, 5000);
    expect(state).toEqual({ hp: 3, maxHp: 3, destroyed: false, destroyedAt: 0 });
  });
});
