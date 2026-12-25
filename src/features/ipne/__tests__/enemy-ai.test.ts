import { detectPlayer, shouldChase, shouldStopChase } from '../domain/policies/enemy-ai/ai-geometry';
import { updatePatrolEnemy } from '../domain/policies/enemy-ai/behaviors/patrol-behavior';
import { updateFleeEnemy } from '../domain/policies/enemy-ai/behaviors/flee-behavior';
import { updateRangedEnemy } from '../domain/policies/enemy-ai/behaviors/ranged-behavior';
import { createPatrolEnemy, createSpecimenEnemy, createRangedEnemy } from '../domain/entities/enemy';
import { Enemy, EnemyState } from '../domain/types/enemy';
import { TileType } from '../domain/types/world';
import { updateEnemiesWithContact } from '../domain/policies/enemy-ai/enemy-orchestrator';
import { createTestMap, createTestPlayer } from './test-utils';
import { SequentialIdGenerator } from '../infrastructure/id/sequential-id-generator';
import { MathRandomProvider } from '../infrastructure/random/random-provider';

const idGen = new SequentialIdGenerator();
const random = new MathRandomProvider();

describe('enemyAI', () => {
  test('視認判定が正しいこと', () => {
    const enemy = createPatrolEnemy(1, 1, idGen);
    const player = createTestPlayer(2, 2);
    expect(detectPlayer(enemy, player)).toBe(true);

    const farPlayer = createTestPlayer(10, 10);
    expect(detectPlayer(enemy, farPlayer)).toBe(false);
  });

  test('追跡開始条件が正しいこと', () => {
    const enemy = createPatrolEnemy(1, 1, idGen);
    const player = createTestPlayer(2, 2);
    expect(shouldChase(enemy, player)).toBe(true);
  });

  test('追跡中断条件が正しいこと（距離超過）', () => {
    const enemy = createPatrolEnemy(1, 1, idGen);
    const player = createTestPlayer(20, 20);
    expect(shouldStopChase(enemy, player, 0)).toBe(true);
  });

  test('巡回移動がパスに沿って進むこと', () => {
    const map = createTestMap();
    const enemy = {
      ...createPatrolEnemy(1, 1, idGen),
      patrolPath: [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
      patrolIndex: 1,
      state: EnemyState.PATROL,
    };
    const player = createTestPlayer(5, 5);

    const updated = updatePatrolEnemy(enemy, player, map, 0, random);
    expect(updated.x).toBe(2);
    expect(updated.y).toBe(1);
  });

  describe('巡回の往復', () => {
    const map = createTestMap(12, 12);
    const farPlayer = { x: 100, y: 100 };
    // (2,2) から (5,2) までの往復
    const patrolPath = [2, 3, 4, 5, 4, 3].map(x => ({ x, y: 2 }));
    const walker = (id: string, x: number, patrolIndex: number): Enemy => ({
      ...createPatrolEnemy(x, 2, idGen), id, patrolPath, patrolIndex, speed: 2,
    });
    /** ゲームループと同じ200msごとに進め、各回の敵の x を返す */
    const run = (enemies: Enemy[], ticks: number): number[][] => {
      let current = enemies;
      return Array.from({ length: ticks }, (_, i) => {
        current = updateEnemiesWithContact(current, farPlayer, map, 1000 + i * 200, random).enemies;
        return current.map(e => e.x);
      });
    };

    test('動ける間隔より細かく更新しても、端から端まで往復すること', () => {
      const xs = run([walker('a', 2, 0)], 80).map(([x]) => x);
      const turns = xs.filter((x, i) => i === 0 || x !== xs[i - 1]).slice(0, 7);
      expect(turns).toEqual([3, 4, 5, 4, 3, 2, 3]);
    });

    test('ほかの敵に道をふさがれたら引き返すこと', () => {
      const blocker = { ...createSpecimenEnemy(4, 2, idGen), id: 'b', speed: 0.001, lastMoveAt: 1000 };
      const xs = run([walker('a', 2, 0), blocker], 40).map(([x]) => x);
      expect(xs.slice(-20)).toEqual(expect.arrayContaining([2, 3]));
    });

    test('経路の外で壁に突き当たっても、止まり続けないこと', () => {
      const walled = createTestMap(12, 12);
      walled[3][3] = TileType.WALL;
      const enemy = { ...walker('a', 3, 1), y: 4 };
      const moved = updatePatrolEnemy(enemy, farPlayer, walled, 0, random);
      expect({ x: moved.x, y: moved.y }).not.toEqual({ x: 3, y: 4 });
    });
  });

  test('標本型移動がプレイヤーから離れること', () => {
    const map = createTestMap();
    const enemy = createSpecimenEnemy(3, 3, idGen);
    const player = createTestPlayer(2, 3);

    const updated = updateFleeEnemy(enemy, player, map, 0);
    expect(updated.x).toBeGreaterThan(3);
  });

  describe('遠隔攻撃型敵', () => {
    test('遠隔攻撃型敵が正しく生成されること', () => {
      const enemy = createRangedEnemy(3, 3, idGen);
      expect(enemy.attackRange).toBe(4);
      expect(enemy.detectionRange).toBe(7);
    });

    test('プレイヤーが近すぎる場合は後退すること', () => {
      const map = createTestMap(10, 10); // 大きいマップを使用
      const enemy = createRangedEnemy(4, 4, idGen);
      const player = createTestPlayer(3, 4); // 距離1（近すぎる）

      const updated = updateRangedEnemy(enemy, player, map, 0);
      expect(updated.state).toBe(EnemyState.CHASE);
      // 後退するのでxが増加
      expect(updated.x).toBeGreaterThan(4);
    });

    test('プレイヤーが攻撃射程外の場合は接近すること', () => {
      const map = createTestMap(15, 15); // 大きいマップを使用
      const enemy = createRangedEnemy(2, 2, idGen);
      const player = createTestPlayer(8, 2); // 距離6（射程4外）

      const updated = updateRangedEnemy(enemy, player, map, 0);
      expect(updated.state).toBe(EnemyState.CHASE);
      // 接近するのでxが増加
      expect(updated.x).toBeGreaterThan(2);
    });

    test('適切な距離を保っている場合はその場に留まること', () => {
      const map = createTestMap(10, 10);
      const enemy = createRangedEnemy(5, 3, idGen);
      const player = createTestPlayer(2, 3); // 距離3（適切な距離）

      const updated = updateRangedEnemy(enemy, player, map, 0);
      expect(updated.state).toBe(EnemyState.CHASE);
      // 距離が適切なのでその場に留まる
      expect(updated.x).toBe(5);
      expect(updated.y).toBe(3);
    });

    test('プレイヤーを見失ったら帰還すること', () => {
      const map = createTestMap(10, 10);
      const enemy = {
        ...createRangedEnemy(3, 3, idGen),
        state: EnemyState.CHASE,
        lastSeenAt: 0,
      };
      const player = createTestPlayer(20, 20); // 検知範囲外

      const updated = updateRangedEnemy(enemy, player, map, 5000);
      expect(updated.state).toBe(EnemyState.RETURN);
    });
  });
});
