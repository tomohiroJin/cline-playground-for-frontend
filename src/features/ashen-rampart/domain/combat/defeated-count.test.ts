import { countDefeatedEnemies } from './defeated-count';
import type { ActiveEnemy } from './combat-state';

const enemy = (id: number, patch: Partial<ActiveEnemy>): ActiveEnemy => ({
  id,
  enemyId: 'grunt',
  hp: 10,
  maxHp: 10,
  progress: 0,
  spawnTick: 0,
  laneIndex: 0,
  alive: true,
  leaked: false,
  groundedUntilTick: 0,
  ...patch,
});

describe('countDefeatedEnemies', () => {
  it('倒した敵だけを数える（生きている敵と、砦に届いた敵は数えない）', () => {
    const enemies = [
      enemy(1, { alive: false, hp: 0 }),
      enemy(2, { alive: false, hp: 0 }),
      enemy(3, { alive: false, leaked: true }),
      enemy(4, {}),
    ];
    expect(countDefeatedEnemies({ enemies })).toBe(2);
  });

  it('敵がいなければ 0', () => {
    expect(countDefeatedEnemies({ enemies: [] })).toBe(0);
  });
});
