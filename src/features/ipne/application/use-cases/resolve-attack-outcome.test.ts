/**
 * 攻撃の結果（気力・コンボ・ドロップ・レベルアップ）のテスト
 */
import { MockRandomProvider } from '../../__tests__/mocks/mock-random-provider';
import { createTestEnemy } from '../../__tests__/test-utils';
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { createPlayer } from '../../domain/entities/player';
import { createComboState } from '../../domain/services/combo-service';
import { Enemy, EnemyType } from '../../domain/types/enemy';
import { ItemType } from '../../domain/types/items';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { AttackOutcomeInput, resolveAttackOutcome } from './resolve-attack-outcome';

const NOW = 5000;
const { gaugePerHit, gaugePerKill } = GAME_BALANCE.skill;
const hit = (enemy: Enemy, damage: number): Enemy => ({ ...enemy, hp: Math.max(0, enemy.hp - damage) });

const resolve = (before: Enemy[], after: Enemy[], overrides: Partial<AttackOutcomeInput> = {}) => resolveAttackOutcome({
  player: createPlayer(5, 5), before, after, items: [], combo: createComboState(), pendingLevelPoints: 0, maxLevel: 10,
  now: NOW, random: new MockRandomProvider(0.99), idGenerator: new SequentialIdGenerator(), fillsGauge: true, ...overrides,
});

describe('攻撃の結果', () => {
  it('誰にも当たらなければ、何も変わらない', () => {
    const enemies = [createTestEnemy(EnemyType.PATROL, 6, 5)];
    const outcome = resolve(enemies, enemies);
    expect(outcome).toMatchObject({ hits: [], killed: [], levelUps: [], player: { skillGauge: 0, killCount: 0 } });
  });

  it('当てた敵ごとに、与えたダメージと気力が付く', () => {
    const enemies = [createTestEnemy(EnemyType.PATROL, 6, 5), createTestEnemy(EnemyType.PATROL, 4, 5)];
    const outcome = resolve(enemies, enemies.map(enemy => hit(enemy, 2)));
    expect(outcome.hits.map(({ damage }) => damage)).toEqual([2, 2]);
    expect(outcome.player.skillGauge).toBe(gaugePerHit * 2);
  });

  it('倒すと、撃破数・コンボ・気力が増え、倒れる演出が始まる', () => {
    const enemies = [createTestEnemy(EnemyType.CHARGE, 6, 5)];
    const outcome = resolve(enemies, [hit(enemies[0], 99)]);
    expect(outcome.player).toMatchObject({ killCount: 1, skillGauge: gaugePerHit + gaugePerKill });
    expect(outcome.combo).toMatchObject({ count: 1, lastKillTime: NOW });
    expect(outcome.enemies[0]).toMatchObject({ isDying: true, deathStartTime: NOW });
    expect(outcome.killed.map(({ enemy }) => enemy.id)).toEqual([enemies[0].id]);
  });

  it('すでに倒れている敵は、数え直さない', () => {
    const dying = { ...createTestEnemy(EnemyType.CHARGE, 6, 5), hp: 0, isDying: true, deathStartTime: 4900 };
    expect(resolve([dying], [dying])).toMatchObject({ killed: [], player: { killCount: 0 }, enemies: [{ deathStartTime: 4900 }] });
  });

  it('技の攻撃では気力がたまらない', () => {
    const enemies = [createTestEnemy(EnemyType.CHARGE, 6, 5)];
    expect(resolve(enemies, [hit(enemies[0], 99)], { fillsGauge: false }).player.skillGauge).toBe(0);
  });

  it('ボスを倒すと鍵を落とし、元からある品は残る', () => {
    const boss = createTestEnemy(EnemyType.BOSS, 6, 5);
    const item = { id: 'item-old', x: 1, y: 1, type: ItemType.HEALTH_SMALL, healAmount: 3 };
    const outcome = resolve([boss], [hit(boss, 99)], { items: [item] });
    expect(outcome.items).toEqual([item, expect.objectContaining({ type: ItemType.KEY, x: 6, y: 5 })]);
    expect(outcome.player.bossKills).toBe(1);
  });

  it('まとめて倒すと、足りた分だけレベルアップし、上限で止まる', () => {
    const enemies = [6, 7].map(x => createTestEnemy(EnemyType.CHARGE, x, 5));
    const after = enemies.map(enemy => hit(enemy, 99));
    expect(resolve(enemies, after)).toMatchObject({ levelUps: [2, 3], pendingLevelPoints: 2 });
    expect(resolve(enemies, after, { maxLevel: 2 })).toMatchObject({ levelUps: [2], pendingLevelPoints: 1 });
  });
});
