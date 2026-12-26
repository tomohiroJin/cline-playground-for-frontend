// セル描画コンポーネント

import React from 'react';
import type { PowerType } from '../../domain/types';
import { POWER_TYPES } from '../../domain/constants';
import { CellWrapper } from '../FalldownShooterPage.styles';

interface CellProps {
  x: number;
  y: number;
  color: string;
  size: number;
  power?: PowerType | null;
  hard?: boolean;
}

export const CellComponent: React.FC<CellProps> = React.memo(({ x, y, color, size, power, hard = false }) => {
  const p = power ? POWER_TYPES[power] : null;
  return (
    <CellWrapper $x={x} $y={y} $size={size} $color={p?.color || color} $hasPower={!!p} $hard={hard}>
      {p?.icon}
    </CellWrapper>
  );
});
CellComponent.displayName = 'CellComponent';
