/**
 * 習得済みの特性の一覧（強化の選択と一時停止の画面で共用）
 */
import React from 'react';
import { findPerk } from '../../domain/services/upgrade-service';
import type { Player } from '../../domain/types/player';
import { OwnedPerksText } from '../IpnePage.styles';

export const OwnedPerks: React.FC<{ player: Player }> = ({ player }) =>
  player.perks.length > 0 ? (
    <OwnedPerksText>習得済みの特性: {player.perks.map(id => findPerk(id)?.name).join('、')}</OwnedPerksText>
  ) : null;
