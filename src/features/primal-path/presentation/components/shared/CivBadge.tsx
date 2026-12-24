/**
 * 文明バッジコンポーネント
 * 文明タイプのバッジ表示
 */
import React from 'react';
import type { CivTypeExt } from '../../../domain/types/common';
import { TC, TN } from '../../../domain/constants/civilization';

export interface CivBadgeProps {
  type: CivTypeExt;
  extra?: string;
}

export const CivBadge: React.FC<CivBadgeProps> = ({ type, extra }) => (
  <span style={{
    background: TC[type] + '18', color: TC[type], border: `1px solid ${TC[type]}40`,
    fontSize: 11, padding: '1px 6px', borderRadius: 10, display: 'inline-block',
  }}>
    {extra || ''}{TN[type]}
  </span>
);
