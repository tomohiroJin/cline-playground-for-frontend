/**
 * 一時停止の画面
 */
import React from 'react';
import type { Player } from '../../domain/types/player';
import { OwnedPerks } from './OwnedPerks';
import { PauseStats } from './GameHUD.styles';
import { PlayerStatList } from './PlayerStatList';
import { SurveyLog } from './SurveyLog';
import {
  LevelUpCloseButton,
  LevelUpOverlay,
  LevelUpSubtitle,
  LevelUpTitle,
  OverlayActions,
  OverlayPrimaryButton,
} from '../IpnePage.styles';

export const PauseMenu: React.FC<{ player: Player; onResume: () => void; onHelp: () => void }> = ({
  player,
  onResume,
  onHelp,
}) => (
  <LevelUpOverlay role="dialog" aria-label="一時停止中">
    <LevelUpTitle>一時停止中</LevelUpTitle>
    <LevelUpSubtitle>敵も経過時間も止まっています</LevelUpSubtitle>
    <PauseStats><PlayerStatList player={player} /></PauseStats>
    <OwnedPerks player={player} />
    <SurveyLog player={player} />
    <OverlayActions>
      <OverlayPrimaryButton autoFocus onClick={onResume}>再開する</OverlayPrimaryButton>
      <LevelUpCloseButton onClick={onHelp}>ヘルプを見る</LevelUpCloseButton>
    </OverlayActions>
  </LevelUpOverlay>
);
