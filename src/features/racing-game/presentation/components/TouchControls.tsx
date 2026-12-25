// タッチ用の左右ボタン（自由対戦とキャンペーンで共通）

import React from 'react';
import { MobileControls, TouchButton } from '../RacingGamePage.styles';

export interface TouchControlsProps {
  readonly setTouch: (side: 'L' | 'R', active: boolean) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ setTouch }) => (
  <MobileControls>
    <TouchButton
      onTouchStart={() => setTouch('L', true)}
      onTouchEnd={() => setTouch('L', false)}
      onTouchCancel={() => setTouch('L', false)}
    >
      ◀
    </TouchButton>
    <TouchButton
      onTouchStart={() => setTouch('R', true)}
      onTouchEnd={() => setTouch('R', false)}
      onTouchCancel={() => setTouch('R', false)}
    >
      ▶
    </TouchButton>
  </MobileControls>
);
