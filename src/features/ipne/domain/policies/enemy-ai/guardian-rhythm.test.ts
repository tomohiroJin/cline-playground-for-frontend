/**
 * 層の番人の、構えの間合いのテスト
 */
import { createTestEnemy } from '../../../__tests__/test-utils';
import { GAME_BALANCE } from '../../config/game-balance';
import { STAGE_CONFIGS } from '../../config/stage-config';
import { EnemyType } from '../../types/enemy';
import { getWindupRest, startAttackWindup } from './attack-state';

it('決まった順番の長さで構え、終わると最初へ戻る', () => {
  let boss = { ...createTestEnemy(EnemyType.BOSS, 5, 5), windupPattern: [700, 400] };
  const lengths = [0, 1, 2].map(() => {
    boss = { ...startAttackWindup(boss, { x: 6, y: 5 }, 1000), windupPattern: boss.windupPattern };
    return (boss.attackWindupUntil ?? 0) - 1000;
  });
  expect(lengths).toEqual([700, 400, 700]);
});

it('構えの残りは、その回の長さに合わせて減る', () => {
  const boss = startAttackWindup({ ...createTestEnemy(EnemyType.BOSS, 5, 5), windupPattern: [400] }, { x: 6, y: 5 }, 1000);
  expect(getWindupRest(boss, 1000)).toBe(1);
  expect(getWindupRest(boss, 1200)).toBe(0.5);
  expect(getWindupRest(boss, 1500)).toBe(0);
});

it('順番は層ごとに違い、どの構えも見てから回避できる長さがある', () => {
  const patterns = Object.values(STAGE_CONFIGS).map(({ guardian }) => guardian.windupPattern);
  expect(new Set(patterns.map(pattern => pattern.join())).size).toBe(patterns.length);
  expect(Math.min(...patterns.flat())).toBeGreaterThan(GAME_BALANCE.enemyAi.attackWindupMs);
});
