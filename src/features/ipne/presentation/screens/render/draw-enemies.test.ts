/**
 * 敵の攻撃フレーム選択（溜め→攻撃の2段モーション）のテスト
 *
 * selectEnemyAttackFrame は進行度（0〜1）を受け取り、
 * 前 ENEMY_WINDUP_RATIO（40%）は溜めフレーム、残り60%は攻撃フレームを返す純粋関数。
 */
import { createTestEnemy } from '../../../__tests__/test-utils';
import { getAttackWindupMs, resolveAttackWindup, startAttackWindup } from '../../../domain/policies/enemy-ai/attack-state';
import { EnemyType } from '../../../domain/types/enemy';
import {
  PATROL_ATTACK_FRAME,
  CHARGE_RUSH_FRAME,
  RANGED_CAST_FRAME,
  SPECIMEN_MUTATE_FRAME,
  BOSS_ATTACK_FRAME,
  MINI_BOSS_ATTACK_FRAME,
  MEGA_BOSS_ATTACK_FRAME,
  PATROL_WINDUP_FRAME,
  CHARGE_WINDUP_FRAME,
  RANGED_WINDUP_FRAME,
  SPECIMEN_WINDUP_FRAME,
  BOSS_WINDUP_FRAME,
  MINI_BOSS_WINDUP_FRAME,
  MEGA_BOSS_WINDUP_FRAME,
} from '../../sprites/enemy-sprites';
import { ENEMY_WINDUP_RATIO, getEnemyAttackProgress, selectEnemyAttackFrame } from './draw-enemies';

describe('ENEMY_WINDUP_RATIO', () => {
  it('前40%が溜めの境界値である', () => {
    expect(ENEMY_WINDUP_RATIO).toBe(0.4);
  });
});

describe('selectEnemyAttackFrame', () => {
  const cases = [
    [EnemyType.PATROL, PATROL_WINDUP_FRAME, PATROL_ATTACK_FRAME],
    [EnemyType.CHARGE, CHARGE_WINDUP_FRAME, CHARGE_RUSH_FRAME],
    [EnemyType.RANGED, RANGED_WINDUP_FRAME, RANGED_CAST_FRAME],
    [EnemyType.SPECIMEN, SPECIMEN_WINDUP_FRAME, SPECIMEN_MUTATE_FRAME],
    [EnemyType.BOSS, BOSS_WINDUP_FRAME, BOSS_ATTACK_FRAME],
    [EnemyType.MINI_BOSS, MINI_BOSS_WINDUP_FRAME, MINI_BOSS_ATTACK_FRAME],
    [EnemyType.MEGA_BOSS, MEGA_BOSS_WINDUP_FRAME, MEGA_BOSS_ATTACK_FRAME],
  ] as const;

  it.each(cases)('%s: 進行度 0.39 は溜め、0.4 以降は攻撃フレームを返す', (type, windupFrame, attackFrame) => {
    expect(selectEnemyAttackFrame(type, 0.39)).toBe(windupFrame);
    expect(selectEnemyAttackFrame(type, 0.4)).toBe(attackFrame);
  });

  it.each(cases)('%s: 進行度 0 は溜め、進行度 1 は攻撃フレームを返す', (type, windupFrame, attackFrame) => {
    expect(selectEnemyAttackFrame(type, 0)).toBe(windupFrame);
    expect(selectEnemyAttackFrame(type, 1)).toBe(attackFrame);
  });

  it('未知の敵タイプは null を返す', () => {
    expect(selectEnemyAttackFrame('unknown', 0.5)).toBeNull();
  });

  it('attackAnimUntil 未設定の ATTACK は攻撃フレームにフォールバックする（従来挙動の保存）', () => {
    expect(selectEnemyAttackFrame(EnemyType.PATROL, 1)).toBe(PATROL_ATTACK_FRAME);
  });
});

describe('getEnemyAttackProgress', () => {
  const START = 1000;
  const boss = createTestEnemy(EnemyType.BOSS, 5, 5);
  const player = { x: 7, y: 5 };
  const winding = startAttackWindup(boss, player, START);
  const strikeAt = START + getAttackWindupMs(EnemyType.BOSS);

  it('構えても攻撃してもいない敵には進行度がない', () => {
    expect(getEnemyAttackProgress(boss, START)).toBeUndefined();
  });

  it('構えている間は、当たるまでずっと溜めの絵になる', () => {
    expect(getEnemyAttackProgress(winding, START)).toBe(0);
    // 敵の更新を待つ間に、構えの時刻を過ぎても攻撃の絵にしない
    expect(getEnemyAttackProgress(winding, strikeAt + 100)).toBeLessThan(ENEMY_WINDUP_RATIO);
  });

  it('構えの後は、溜めを繰り返さず攻撃の絵から始まる', () => {
    const { enemy } = resolveAttackWindup(winding, player, Array.from({ length: 10 }, () => Array(10).fill(0)), strikeAt);
    expect(getEnemyAttackProgress(enemy, strikeAt)).toBeCloseTo(ENEMY_WINDUP_RATIO);
  });
});
