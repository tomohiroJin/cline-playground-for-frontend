/**
 * 敵の攻撃の構えのテスト
 *
 * ゲームループと同じ200msごとに進め、射程に入ってから当たるまでを確かめる。
 */
import { createTestEnemy, createTestMap } from '../../../__tests__/test-utils';
import { MockRandomProvider } from '../../../__tests__/mocks/mock-random-provider';
import { damageEnemy } from '../../entities/enemy';
import { Enemy, EnemyState, EnemyType, EnemyTypeValue } from '../../types/enemy';
import { Wall, WallState, WallType } from '../../types/gimmicks';
import { GameMap, Position, TileType } from '../../types/world';
import { updateEnemiesWithContact } from './enemy-orchestrator';

const TICK_MS = 200;
const START = 10_000;
const NEAR: Position = { x: 8, y: 5 };
const AWAY: Position = { x: 9, y: 5 };
const random = new MockRandomProvider(0.99);

/** 敵1体を進め、各回の攻撃のダメージと最後の敵を返す */
const run = (
  enemy: Enemy, players: readonly Position[], map: GameMap = createTestMap(20, 20), walls: Wall[] = []
) => {
  let current = enemy;
  const damages = players.map((player, i) => {
    const result = updateEnemiesWithContact([current], player, map, START + i * TICK_MS, random, walls);
    current = result.enemies[0];
    return result.attackDamage;
  });
  return { damages, enemy: current };
};
const stay = (count: number, at = NEAR) => Array<Position>(count).fill(at);
const at5 = (type: EnemyTypeValue) => createTestEnemy(type, 5, 5);

describe('敵の攻撃の構え', () => {
  it('射程に入った瞬間には当たらず、構えの後に当たる', () => {
    expect(run(at5(EnemyType.PATROL), stay(3)).damages).toEqual([0, 0, 1]);
  });

  it('ボスは通常の敵より長く構える', () => {
    expect(run(at5(EnemyType.BOSS), stay(5)).damages).toEqual([0, 0, 0, 0, 4]);
  });

  it('構えの間に射程の外へ出ると空振りする', () => {
    const { damages, enemy } = run(at5(EnemyType.BOSS), [NEAR, NEAR, NEAR, AWAY, AWAY]);
    expect(damages).toEqual([0, 0, 0, 0, 0]);
    expect(enemy.state).toBe(EnemyState.ATTACK);
    expect(enemy.attackWindupUntil).toBeUndefined();
  });

  it('近づいて射程に入ったら、その場ですぐに構える', () => {
    const result = updateEnemiesWithContact([at5(EnemyType.PATROL)], AWAY, createTestMap(20, 20), START, random);
    expect(result.enemies[0].x).toBe(6);
    expect(result.enemies[0].attackWindupUntil).toBeDefined();
  });

  it('構えている間は動かない', () => {
    const { enemy } = run(at5(EnemyType.BOSS), stay(3));
    expect({ x: enemy.x, y: enemy.y }).toEqual({ x: 5, y: 5 });
    expect(enemy.attackWindupUntil).toBeDefined();
  });

  it('攻撃の間隔は、構えの分だけ延びない', () => {
    const hits = run(at5(EnemyType.PATROL), stay(15)).damages.flatMap((damage, i) => (damage > 0 ? [i * TICK_MS] : []));
    expect(hits).toEqual([400, 1400, 2400]);
  });

  it('隣にいる相手にも、体当たりではなく構えから入る', () => {
    const result = updateEnemiesWithContact(
      [at5(EnemyType.BOSS)], { x: 6, y: 5 }, createTestMap(20, 20), START, random
    );
    expect(result.contactDamage).toBe(0);
    expect(result.enemies[0].attackWindupUntil).toBeDefined();
  });

  it('殴られて弾かれても構えは解けず、弾かれた先から届く相手に当たる', () => {
    const winding = run(at5(EnemyType.BOSS), stay(1)).enemy;
    const knocked = { ...winding, x: 6, state: EnemyState.KNOCKBACK, knockbackUntil: START + 200 };
    const result = updateEnemiesWithContact([knocked], AWAY, createTestMap(20, 20), START + 800, random);
    expect(result.attackDamage).toBe(4);
  });

  it('構えの途中で倒された敵は攻撃しない', () => {
    const winding = run(at5(EnemyType.BOSS), stay(1)).enemy;
    const dying = { ...damageEnemy(winding, 99), isDying: true, deathStartTime: START + 500 };
    const result = updateEnemiesWithContact([dying], NEAR, createTestMap(20, 20), START + 800, random);
    expect(result.attackDamage).toBe(0);
  });

  it('壁を挟んだ相手には構えず、当たらない', () => {
    const map = createTestMap(20, 20);
    for (let y = 0; y < 20; y++) map[y][6] = TileType.WALL;
    const { damages, enemy } = run(at5(EnemyType.PATROL), stay(10, { x: 7, y: 5 }), map);
    expect(damages.every(damage => damage === 0)).toBe(true);
    expect(enemy.attackWindupUntil).toBeUndefined();
  });

  it('壊した壁の向こうの相手には当たる', () => {
    const map = createTestMap(20, 20);
    for (let y = 0; y < 20; y++) map[y][6] = TileType.WALL;
    const broken: Wall = { x: 6, y: 5, type: WallType.BREAKABLE, state: WallState.BROKEN };
    expect(run(at5(EnemyType.PATROL), stay(3, { x: 7, y: 5 }), map, [broken]).damages).toEqual([0, 0, 1]);
  });
});
