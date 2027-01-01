/**
 * 習得済みの特性と調査の成果の一覧（強化の選択と一時停止の画面で共用）
 */
import React from 'react';
import { listInsightNames } from '../../domain/services/insight-service';
import { findPerk } from '../../domain/services/upgrade-service';
import type { Player } from '../../domain/types/player';
import { OwnedPerksText } from '../IpnePage.styles';

export const OwnedPerks: React.FC<{ player: Player }> = ({ player }) => {
  const insights = listInsightNames(player);
  return (
    <>
      {player.perks.length > 0 && (
        <OwnedPerksText>習得済みの特性: {player.perks.map(id => findPerk(id)?.name).join('、')}</OwnedPerksText>
      )}
      {insights.length > 0 && <OwnedPerksText>調査の成果: {insights.join('、')}</OwnedPerksText>}
    </>
  );
};
