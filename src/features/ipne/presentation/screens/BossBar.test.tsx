import React from 'react';
import { render, screen } from '@testing-library/react';
import { createEnemy } from '../../domain/entities/enemy';
import { EnemyType } from '../../domain/types/enemy';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { BossBar, findShownBoss } from './BossBar';

const ids = new SequentialIdGenerator();
const PLAYER = { x: 10, y: 10 };

describe('ボスの体力', () => {
  it('近くのボスの名前と残りの体力を出す', () => {
    const boss = { ...createEnemy(EnemyType.BOSS, 13, 10, ids), hp: 12 };
    render(<BossBar enemies={[boss]} player={PLAYER} stage={2} />);
    expect(screen.getByText('第二層の番人')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'ボスの体力' })).toHaveAttribute('aria-valuenow', '12');
  });

  it('遠いボス・倒したボス・普通の敵は出さない', () => {
    const enemies = [
      createEnemy(EnemyType.BOSS, 30, 10, ids),
      { ...createEnemy(EnemyType.MINI_BOSS, 11, 10, ids), hp: 0 },
      createEnemy(EnemyType.PATROL, 11, 10, ids),
    ];
    expect(findShownBoss(enemies, PLAYER)).toBeUndefined();
  });

  it('近くに2体いるときは、層の番人を優先する', () => {
    const mini = createEnemy(EnemyType.MINI_BOSS, 11, 10, ids);
    const boss = createEnemy(EnemyType.BOSS, 14, 10, ids);
    expect(findShownBoss([mini, boss], PLAYER)).toBe(boss);
  });
});
