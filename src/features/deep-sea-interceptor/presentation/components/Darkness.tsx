// ============================================================================
// Deep Sea Interceptor - 暗闇（ステージ4）
// ============================================================================

import React from 'react';
import type { Position } from '../../domain/types';

interface DarknessProps {
  player: Position;
  /** 発光プランクトンに触れて、全体が見えているか */
  isLit: boolean;
}

/** 自機のまわりだけが見える暗闇。発光している間は晴れる */
export default function Darkness({ player, isLit }: DarknessProps) {
  return (
    <div
      data-testid="darkness"
      style={{
        position: 'absolute',
        inset: 0,
        background: `radial-gradient(circle 400px at ${player.x}px ${player.y}px, transparent 45%, rgba(0,4,12,0.92) 100%)`,
        opacity: isLit ? 0 : 1,
        transition: 'opacity 0.3s',
        pointerEvents: 'none',
      }}
    />
  );
}
