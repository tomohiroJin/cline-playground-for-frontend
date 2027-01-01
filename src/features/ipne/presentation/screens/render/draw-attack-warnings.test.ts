/**
 * 敵の攻撃の予告のテスト
 */
import { createTestEnemy, createTestMap } from '../../../__tests__/test-utils';
import { getAttackWindupMs, startAttackWindup } from '../../../domain/policies/enemy-ai/attack-state';
import { EnemyType } from '../../../domain/types/enemy';
import { TileType } from '../../../domain/types/world';
import { getWarningTiles } from './draw-attack-warnings';

const START = 1000;
const player = { x: 8, y: 5 };
const boss = createTestEnemy(EnemyType.BOSS, 5, 5);
const winding = startAttackWindup(boss, player, START);
const show = (enemies: typeof boss[], now = START, map = createTestMap(12, 12)) =>
  getWarningTiles({ enemies, map, walls: [], now });

describe('敵の攻撃の予告', () => {
  it('構えていない敵のマスは示さない', () => {
    expect(show([boss]).size).toBe(0);
  });

  it('構えている敵の攻撃が届くマスを示し、壁の向こうは示さない', () => {
    const map = createTestMap(12, 12);
    map[5][6] = TileType.WALL;
    const tiles = show([winding], START, map);
    expect(tiles.has('5,8')).toBe(true);
    expect(tiles.has('7,5')).toBe(false);
    expect(tiles.has('9,5')).toBe(false);
  });

  it('当たる時刻が迫るほど濃くなる', () => {
    const early = show([winding]).get('5,5')?.alpha ?? 0;
    const late = show([winding], START + getAttackWindupMs(createTestEnemy(EnemyType.BOSS, 5, 5))).get('5,5')?.alpha ?? 0;
    expect(late).toBeGreaterThan(early);
  });

  it('倒された敵の予告は消える', () => {
    expect(show([{ ...winding, hp: 0, isDying: true }]).size).toBe(0);
  });
});
