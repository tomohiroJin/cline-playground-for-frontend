/**
 * 能力値の一覧（広い画面の右の欄と、一時停止の画面で共用）
 */
import React from 'react';
import type { Player } from '../../domain/types/player';
import { StatGrid } from './GameHUD.styles';

export const PlayerStatList: React.FC<{ player: Player }> = ({ player: { stats, killCount } }) => (
  <StatGrid>
    <dt>攻撃力</dt><dd>{stats.attackPower}</dd>
    <dt>攻撃距離</dt><dd>{stats.attackRange}</dd>
    <dt>移動速度</dt><dd>{stats.moveSpeed}</dd>
    <dt>攻撃間隔</dt><dd>{stats.attackSpeed.toFixed(1)}</dd>
    <dt>回復ボーナス</dt><dd>+{stats.healBonus}</dd>
    <dt>撃破数</dt><dd>{killCount}</dd>
  </StatGrid>
);
