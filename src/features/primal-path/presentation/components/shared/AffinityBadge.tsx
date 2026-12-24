/**
 * 相性バッジコンポーネント
 * バイオームと文明レベルの相性表示
 */
import React from 'react';
import type { BiomeIdExt, CivLevels } from '../../../domain/types/common';
import { biomeBonus } from '../../../domain/battle/combat-calculator';

export interface AffinityBadgeProps {
  biome: BiomeIdExt;
  levels: CivLevels;
}

export const AffinityBadge: React.FC<AffinityBadgeProps> = ({ biome, levels }) => {
  if (biome === 'final') return null;
  const afn = biomeBonus(biome, levels);
  return afn > 1
    ? <span style={{ fontSize: 10, padding: '1px 5px', borderRadius: 6, display: 'inline-block', marginLeft: 3, color: '#50e090', background: '#50e09015', border: '1px solid #50e09030' }}>相性◎ ×{afn}</span>
    : <span style={{ fontSize: 10, padding: '1px 5px', borderRadius: 6, display: 'inline-block', marginLeft: 3, color: '#988070', background: '#98807010', border: '1px solid #98807020' }}>相性─</span>;
};
