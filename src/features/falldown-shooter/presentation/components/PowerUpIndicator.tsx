// パワーアップ表示コンポーネント

import React from 'react';
import type { Powers, PowerTimes, PowerType } from '../../domain/types';
import { CONFIG, POWER_TYPES } from '../../domain/constants';
import { PowerIndicator, PowerBadge, PowerTimeBar } from '../FalldownShooterPage.styles';

export const PowerUpIndicator: React.FC<{ powers: Powers; times?: PowerTimes }> = React.memo(({ powers, times }) => {
  const active = (Object.entries(powers) as [PowerType, boolean][]).filter(
    ([k, v]) => v && k !== 'bomb'
  );
  if (!active.length) return null;
  return (
    <PowerIndicator>
      {active.map(([k]) => (
        <PowerBadge key={k} title={`${POWER_TYPES[k].name}: ${POWER_TYPES[k].desc}`} $color={POWER_TYPES[k].color}>
          {POWER_TYPES[k].icon}
          {times && <PowerTimeBar $ratio={times[k as keyof Powers] / CONFIG.powerUp.duration[k]} />}
        </PowerBadge>
      ))}
    </PowerIndicator>
  );
});
PowerUpIndicator.displayName = 'PowerUpIndicator';
