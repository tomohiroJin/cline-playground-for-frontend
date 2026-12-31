import { leakedEnemiesOf } from './leaked-enemies';
import type { ActiveEnemy } from './combat-state';

const enemy = (id: number, patch: Partial<ActiveEnemy>): ActiveEnemy => ({
  id,
  enemyId: 'swarm',
  hp: 10,
  maxHp: 10,
  progress: 0,
  spawnTick: 0,
  laneIndex: 0,
  alive: false,
  leaked: true,
  groundedUntilTick: 0,
  ...patch,
});

describe('leakedEnemiesOf（砦に通した敵の内訳。Issue #460）', () => {
  it('道と種類ごとに数え、道の順に並べる。倒した敵と生きている敵は入れない', () => {
    const enemies = [
      enemy(1, { laneIndex: 1 }),
      enemy(2, { laneIndex: 0, enemyId: 'runner' }),
      enemy(3, { laneIndex: 1 }),
      enemy(4, { laneIndex: 1, enemyId: 'raven' }),
      enemy(5, { leaked: false }),
      enemy(6, { leaked: false, alive: true }),
    ];
    expect(leakedEnemiesOf({ enemies })).toEqual([
      { laneIndex: 0, enemyId: 'runner', count: 1 },
      { laneIndex: 1, enemyId: 'swarm', count: 2 },
      { laneIndex: 1, enemyId: 'raven', count: 1 },
    ]);
  });

  it('1体も通していなければ空', () => {
    expect(leakedEnemiesOf({ enemies: [enemy(1, { leaked: false })] })).toEqual([]);
  });
});
