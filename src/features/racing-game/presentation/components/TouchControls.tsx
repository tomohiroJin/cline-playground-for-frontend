// タッチ用のボタン（自由対戦とキャンペーンで共通）

import React, { useEffect } from 'react';
import type { TouchButtonId } from '../../application/ports/input-port';
import {
  MobileControls, TouchActions, TouchButton, TouchDriftButton, TouchHint, TouchPauseButton, TouchRow,
} from '../RacingGamePage.styles';

const BUTTON_IDS: readonly TouchButtonId[] = ['L', 'R', 'D'];

export interface TouchControlsProps {
  readonly setTouch: (button: TouchButtonId, active: boolean) => void;
  /** ポーズする。渡さなければポーズのボタンを出さない */
  readonly onPause?: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ setTouch, onPause }) => {
  // 押したままボタンが消えると指を離した知らせが届かないので、消える時に離したことにする
  useEffect(() => () => BUTTON_IDS.forEach(id => setTouch(id, false)), [setTouch]);

  const hold = (id: TouchButtonId) => ({
    onTouchStart: () => setTouch(id, true),
    onTouchEnd: () => setTouch(id, false),
    onTouchCancel: () => setTouch(id, false),
    // 長押しのメニューを出さない
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <MobileControls>
      <TouchRow>
        <TouchButton {...hold('L')}>◀</TouchButton>
        <TouchActions>
          <TouchDriftButton {...hold('D')}>DRIFT</TouchDriftButton>
          {onPause && <TouchPauseButton onClick={onPause} aria-label="ポーズ">⏸</TouchPauseButton>}
        </TouchActions>
        <TouchButton {...hold('R')}>▶</TouchButton>
      </TouchRow>
      <TouchHint>曲がりながら DRIFT を押し続け、離すと加速します</TouchHint>
    </MobileControls>
  );
};
