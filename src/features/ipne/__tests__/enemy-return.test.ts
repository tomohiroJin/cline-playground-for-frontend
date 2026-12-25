/**
 * 追跡をやめた敵が、壁を回り込んで初期位置へ戻る動きのテスト
 */
import { updateEnemiesWithContact } from '../domain/policies/enemy-ai/enemy-orchestrator';
import { createPatrolEnemy, createRangedEnemy } from '../domain/entities/enemy';
import { Enemy, EnemyState } from '../domain/types/enemy';
import { aMap } from './builders/map-builder';
import { SequentialIdGenerator } from '../infrastructure/id/sequential-id-generator';
import { MathRandomProvider } from '../infrastructure/random/random-provider';

const idGen = new SequentialIdGenerator();
const random = new MathRandomProvider();
const FAR_PLAYER = { x: 100, y: 100 };

/** ゲームループと同じ200msごとに進め、初期位置に着いた敵を返す（着かなければ undefined） */
const walkHome = (enemy: Enemy, map: ReturnType<ReturnType<typeof aMap>['build']>): Enemy | undefined => {
  let current = enemy;
  for (let i = 1; i <= 150; i++) {
    current = updateEnemiesWithContact([current], FAR_PLAYER, map, i * 200, random).enemies[0];
    if (current.x === current.homePosition.x && current.y === current.homePosition.y) return current;
  }
  return undefined;
};

describe('初期位置への帰還', () => {
  // 初期位置 (2, 5) と敵 (8, 5) の間を、上下に長い壁が隔てる。通れるのは上端だけ
  const map = [2, 3, 4, 5, 6, 7, 8, 9]
    .reduce((builder, y) => builder.withWall(5, y), aMap(11, 11))
    .build();

  test.each([
    ['巡回型', createPatrolEnemy],
    ['遠隔攻撃型', createRangedEnemy],
  ])('%sが、間に壁があっても回り込んで戻れること', (_name, create) => {
    const enemy = { ...create(2, 5, idGen), x: 8, y: 5, state: EnemyState.RETURN };
    expect(walkHome(enemy, map)).toBeDefined();
  });
});
