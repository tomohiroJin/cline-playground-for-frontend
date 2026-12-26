/**
 * ボスの突進のテスト
 */
import { createTestMap } from '../../../../__tests__/test-utils';
import { MockRandomProvider } from '../../../../__tests__/mocks/mock-random-provider';
import { SequentialIdGenerator } from '../../../../infrastructure/id/sequential-id-generator';
import { createEnemy } from '../../../entities/enemy';
import { EnemyType, EnemyTypeValue } from '../../../types/enemy';
import { TileType } from '../../../types/world';
import { updateChargeEnemy } from './charge-behavior';

const map = createTestMap(20, 20);
/** 突進の抽選に必ず当たる乱数で1回動かし、進んだマス数を返す */
const stepsToward = (type: EnemyTypeValue, playerX: number, onMap = map, roll = 0) => {
  const enemy = createEnemy(type, 5, 5, new SequentialIdGenerator());
  return updateChargeEnemy(enemy, { x: playerX, y: 5 }, onMap, 1000, new MockRandomProvider(roll)).x - 5;
};

describe('ボスの突進', () => {
  it.each([EnemyType.BOSS, EnemyType.MEGA_BOSS])('%s は4マス以内のプレイヤーへ2マス詰める', type => {
    expect(stepsToward(type, 8)).toBe(2);
    expect(stepsToward(type, 9)).toBe(2);
  });

  it('抽選に外れたときと、4マスより遠いときは1マスずつ追う', () => {
    expect(stepsToward(EnemyType.MEGA_BOSS, 9, map, 0.99)).toBe(1);
    expect(stepsToward(EnemyType.MEGA_BOSS, 10)).toBe(1);
  });

  it('ミニボスと突進型は突進しない', () => {
    expect(stepsToward(EnemyType.MINI_BOSS, 8)).toBe(1);
    expect(stepsToward(EnemyType.CHARGE, 8)).toBe(1);
  });

  it('壁は突き抜けない', () => {
    const walled = createTestMap(20, 20);
    walled[5][7] = TileType.WALL;
    expect(stepsToward(EnemyType.BOSS, 9, walled)).toBeLessThan(2);
  });
});
