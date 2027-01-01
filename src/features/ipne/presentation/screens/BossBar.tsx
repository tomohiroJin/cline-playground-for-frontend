/**
 * ボスの体力（近くにいる間だけ、戦場の下端に出す）
 */
import React from 'react';
import { getStageConfig } from '../../domain/config/stage-config';
import { manhattanDistance } from '../../domain/services/geometry-service';
import { EnemyType } from '../../domain/types/enemy';
import type { Enemy, EnemyTypeValue } from '../../domain/types/enemy';
import type { StageNumber } from '../../domain/types/stage';
import type { Position } from '../../domain/types/world';
import { BossGauge, BossGaugeFill, BossName, BossPanel } from './GameHUD.styles';

/** 体力を出す距離（マス） */
const SHOW_DISTANCE = 9;

const BOSS_NAMES: Partial<Record<EnemyTypeValue, (stage: StageNumber) => string>> = {
  [EnemyType.BOSS]: stage => getStageConfig(stage).guardian.name,
  [EnemyType.MINI_BOSS]: () => '徘徊する番人',
  [EnemyType.MEGA_BOSS]: stage => getStageConfig(stage).guardian.name,
};

/** 体力を出すボス（層の番人を、徘徊する番人より優先し、次に近いほうを選ぶ） */
export const findShownBoss = (enemies: readonly Enemy[], player: Position): Enemy | undefined =>
  enemies
    .filter(enemy => BOSS_NAMES[enemy.type] && enemy.hp > 0 && manhattanDistance(enemy, player) <= SHOW_DISTANCE)
    .sort((a, b) =>
      Number(a.type === EnemyType.MINI_BOSS) - Number(b.type === EnemyType.MINI_BOSS) ||
      manhattanDistance(a, player) - manhattanDistance(b, player)
    )[0];

export const BossBar: React.FC<{ enemies: readonly Enemy[]; player: Position; stage: StageNumber }> = ({
  enemies, player, stage,
}) => {
  const boss = findShownBoss(enemies, player);
  if (!boss) return null;
  return (
    <BossPanel>
      <BossName>{BOSS_NAMES[boss.type]?.(stage)}</BossName>
      <BossGauge role="meter" aria-label="ボスの体力" aria-valuemin={0} aria-valuemax={boss.maxHp} aria-valuenow={boss.hp}>
        <BossGaugeFill $ratio={boss.hp / boss.maxHp} />
      </BossGauge>
    </BossPanel>
  );
};
