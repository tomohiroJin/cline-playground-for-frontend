// ゲームコントローラーコンポーネント

import React, { ReactNode } from 'react';
import type { HoldAction } from '../../domain/types';
import { ChevronLeftIcon, ChevronRightIcon, CrosshairIcon } from './ControllerIcons';
import { ControlsContainer, ControlBtn } from '../FalldownShooterPage.styles';

interface GameControllerProps {
  onPress: (action: HoldAction) => void;
  onRelease: (action: HoldAction) => void;
}

const BUTTONS: { action: HoldAction; label: string; icon: ReactNode }[] = [
  { action: 'left', label: '左に移動', icon: <ChevronLeftIcon /> },
  { action: 'fire', label: '射撃', icon: <CrosshairIcon /> },
  { action: 'right', label: '右に移動', icon: <ChevronRightIcon /> },
];

/** ゲーミングコントローラー風の操作ボタン。押している間、同じ操作をくり返す */
export const GameController: React.FC<GameControllerProps> = ({ onPress, onRelease }) => (
  <ControlsContainer>
    {BUTTONS.map(({ action, label, icon }) => (
      <ControlBtn
        key={action}
        $variant={action === 'fire' ? 'fire' : 'default'}
        aria-label={label}
        onPointerDown={e => {
          if (e.button) return;
          // 指がボタンの外へずれても、離すまで押したままにする
          e.currentTarget.setPointerCapture?.(e.pointerId);
          onPress(action);
        }}
        onPointerUp={() => onRelease(action)}
        onPointerCancel={() => onRelease(action)}
        onLostPointerCapture={() => onRelease(action)}
        onContextMenu={e => e.preventDefault()}
        onClick={e => {
          // 指やマウスは pointerdown で済んでいる。Enter や読み上げソフトからの操作だけを受ける
          if (e.detail > 0) return;
          onPress(action);
          onRelease(action);
        }}
      >
        {icon}
      </ControlBtn>
    ))}
  </ControlsContainer>
);
