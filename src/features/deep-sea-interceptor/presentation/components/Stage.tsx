// ============================================================================
// Deep Sea Interceptor - 画面に合わせて拡大縮小する舞台
// ============================================================================

import React from 'react';
import { CONFIG } from '../../domain/constants';
import { PageContainer, StageCanvas, StageFrame } from '../DeepSeaInterceptorGame.styles';
import type { StageLayout } from '../stage-layout';

interface StageProps {
  layout: StageLayout;
  /** 舞台の座標（幅 800）で描く中身 */
  children: React.ReactNode;
  /** 縮めずに画面全体へ重ねるもの */
  overlay?: React.ReactNode;
}

/** 幅 800 の座標で描いた中身を、今の画面に収まる大きさで出す */
export default function Stage({ layout, children, overlay }: StageProps) {
  const { scale, height, isControlsBelow } = layout;
  return (
    <PageContainer style={{ alignItems: isControlsBelow ? 'flex-end' : 'center' }}>
      <StageFrame style={{ width: CONFIG.canvas.width * scale, height: height * scale }}>
        <StageCanvas style={{ height, transform: `scale(${scale})` }}>{children}</StageCanvas>
      </StageFrame>
      {overlay}
    </PageContainer>
  );
}
