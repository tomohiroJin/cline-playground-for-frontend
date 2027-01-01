/**
 * 調査の成果を選ぶ画面
 */
import React from 'react';
import { countInsight, findInsight } from '../../domain/services/insight-service';
import type { InsightTypeValue, Player } from '../../domain/types/player';
import {
  LevelUpChoiceLabel, LevelUpChoicesContainer, LevelUpCloseButton, LevelUpOverlay, LevelUpSubtitle, LevelUpTitle,
  PerkChoice, PerkDescription, RemainingPointsText,
} from '../IpnePage.styles';
import { OwnedPerks } from './OwnedPerks';

export const InsightOverlay: React.FC<{
  player: Player;
  offer: readonly InsightTypeValue[];
  onChoose: (id: InsightTypeValue) => void;
  onClose: () => void;
}> = ({ player, offer, onChoose, onClose }) => (
  <LevelUpOverlay>
    <LevelUpTitle>調査の成果</LevelUpTitle>
    <LevelUpSubtitle>三人の記録から学んだことを1つ選んでください</LevelUpSubtitle>
    {player.pendingInsights > 1 && <RemainingPointsText>残りの成果: {player.pendingInsights}</RemainingPointsText>}
    <LevelUpChoicesContainer>
      {offer.flatMap(id => findInsight(id) ?? []).map(({ id, name, description, max }) => (
        <PerkChoice key={id} onClick={() => onChoose(id)}>
          <LevelUpChoiceLabel>「{name}」{max > 1 && `（${countInsight(player, id) + 1} / ${max}）`}</LevelUpChoiceLabel>
          <PerkDescription>{description}</PerkDescription>
        </PerkChoice>
      ))}
    </LevelUpChoicesContainer>
    <OwnedPerks player={player} />
    <LevelUpCloseButton onClick={onClose}>後で選ぶ</LevelUpCloseButton>
  </LevelUpOverlay>
);
