/**
 * 速度コントロールコンポーネント
 * バトル速度の切り替えボタン群
 */
import React from 'react';
import type { GameAction } from '../../hooks/actions';
import { SPEED_OPTS } from '../../../domain/constants/battle';
import { SpeedBtn } from '../../styles';

export interface SpeedControlProps {
  battleSpd: number;
  dispatch: React.Dispatch<GameAction>;
}

export const SpeedControl: React.FC<SpeedControlProps> = ({ battleSpd, dispatch }) => (
  <>
    <span style={{ fontSize: 11, color: '#403828' }}>速度</span>
    {SPEED_OPTS.map(([label, spd]) => (
      <SpeedBtn key={spd} $active={battleSpd === spd}
        onClick={() => dispatch({ type: 'CHANGE_SPEED', speed: spd })}>
        {label}
      </SpeedBtn>
    ))}
    <SpeedBtn $active={battleSpd === 0}
      onClick={() => dispatch({ type: 'CHANGE_SPEED', speed: 0 })}>
      ⏸
    </SpeedBtn>
  </>
);
