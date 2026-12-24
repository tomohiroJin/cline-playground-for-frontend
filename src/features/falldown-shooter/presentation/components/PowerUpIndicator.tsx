// パワーアップ表示コンポーネント

import React from 'react';
import type { Powers, PowerType } from '../../domain/types';
import { POWER_TYPES } from '../../domain/constants';
import { PowerIndicator, PowerBadge } from '../FalldownShooterPage.styles';

export const PowerUpIndicator: React.FC<{ powers: Powers }> = React.memo(({ powers }) => {
  const active = (Object.entries(powers) as [PowerType, boolean][]).filter(
    ([k, v]) => v && k !== 'bomb'
  );
  if (!active.length) return null;
  return (
    <PowerIndicator>
      {active.map(([k]) => (
        <PowerBadge key={k} $color={POWER_TYPES[k].color}>
          {POWER_TYPES[k].icon}
        </PowerBadge>
      ))}
    </PowerIndicator>
  );
});
PowerUpIndicator.displayName = 'PowerUpIndicator';
