// ============================================================================
// Deep Sea Interceptor - 環境ギミックの表示
// ============================================================================

import React from 'react';
import { CONFIG, STAGE_CONFIG } from '../../domain/constants';
import type { GameState } from '../../domain/types';

interface StageGimmicksProps {
  gd: GameState;
  gimmick: (typeof STAGE_CONFIG)[number]['gimmick'];
}

/** ステージごとの環境ギミックを描く */
export default function StageGimmicks({ gd, gimmick }: StageGimmicksProps) {
  return (
    <>
      {/* Stage 1: 海流方向表示 */}
      {gimmick === 'current' && (
        <div
          style={{
            position: 'absolute',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            color: 'rgba(100,180,220,0.4)',
            fontSize: 28,
            pointerEvents: 'none',
          }}
        >
          {gd.currentDirection > 0 ? '→ 海流 →' : '← 海流 ←'}
        </div>
      )}

      {/* Stage 3: 熱水柱 */}
      {gd.thermalVents.map((v, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: v.x - v.width / 2,
            top: 0,
            width: v.width,
            height: '100%',
            background: v.active
              ? 'rgba(255,80,20,0.25)'
              : 'rgba(255,200,100,0.1)',
            borderLeft: v.active ? '3px solid rgba(255,100,30,0.4)' : '2px dashed rgba(255,200,100,0.2)',
            borderRight: v.active ? '3px solid rgba(255,100,30,0.4)' : '2px dashed rgba(255,200,100,0.2)',
            pointerEvents: 'none',
          }}
        />
      ))}

      {/* Stage 5: 水圧の壁 */}
      {gimmick === 'pressure' && gd.pressureBounds.left > 0 && (
        <>
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: gd.pressureBounds.left,
              height: '100%',
              boxSizing: 'border-box',
              background: 'rgba(20,30,90,0.6)',
              borderRight: '4px solid rgba(120,160,255,0.8)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: 0,
              top: 0,
              width: CONFIG.canvas.width - gd.pressureBounds.right,
              height: '100%',
              boxSizing: 'border-box',
              background: 'rgba(20,30,90,0.6)',
              borderLeft: '4px solid rgba(120,160,255,0.8)',
              pointerEvents: 'none',
            }}
          />
        </>
      )}
    </>
  );
}
