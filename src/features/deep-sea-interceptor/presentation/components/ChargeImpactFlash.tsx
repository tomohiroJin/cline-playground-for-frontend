// ============================================================================
// Deep Sea Interceptor - 溜めた一撃が直撃した時の閃光
// ============================================================================

import React from 'react';
import type { ChargeImpact } from '../../domain/types';

/** 閃光を出す時間（ms） */
export const CHARGE_FLASH_DURATION_MS = 350;

/** 広がりきった時の直径 */
const FLASH_SIZE = 260;

interface ChargeImpactFlashProps {
  impact: ChargeImpact;
  /** ゲームの中の時刻 */
  now: number;
}

/** 当たった位置から広がって消える光。時間が過ぎたら何も出さない */
export default function ChargeImpactFlash({ impact, now }: ChargeImpactFlashProps) {
  const progress = (now - impact.time) / CHARGE_FLASH_DURATION_MS;
  if (progress >= 1) return null;
  const size = FLASH_SIZE * (0.4 + 0.6 * progress);
  return (
    <div
      data-testid="charge-impact"
      style={{
        position: 'absolute',
        left: impact.x - size / 2,
        top: impact.y - size / 2,
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'radial-gradient(circle, #fff 0%, rgba(140,220,255,0.8) 35%, rgba(100,200,255,0) 70%)',
        opacity: 1 - progress,
        pointerEvents: 'none',
        zIndex: 30,
      }}
    />
  );
}
