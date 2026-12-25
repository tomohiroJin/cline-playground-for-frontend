/**
 * 一時停止の画面
 */
import React from 'react';
import {
  LevelUpCloseButton,
  LevelUpOverlay,
  LevelUpSubtitle,
  LevelUpTitle,
  OverlayActions,
  OverlayPrimaryButton,
} from '../IpnePage.styles';

export const PauseMenu: React.FC<{ onResume: () => void; onHelp: () => void }> = ({ onResume, onHelp }) => (
  <LevelUpOverlay role="dialog" aria-label="一時停止中">
    <LevelUpTitle>一時停止中</LevelUpTitle>
    <LevelUpSubtitle>敵も経過時間も止まっています</LevelUpSubtitle>
    <OverlayActions>
      <OverlayPrimaryButton autoFocus onClick={onResume}>再開する</OverlayPrimaryButton>
      <LevelUpCloseButton onClick={onHelp}>ヘルプを見る</LevelUpCloseButton>
    </OverlayActions>
  </LevelUpOverlay>
);
