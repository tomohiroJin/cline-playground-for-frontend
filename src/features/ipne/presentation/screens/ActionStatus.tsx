/**
 * 技の気力と、残りの調査地点の表示
 */
import React from 'react';
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { canUseSkill, SKILLS } from '../../domain/services/skill-service';
import type { Player } from '../../domain/types/player';
import { SurveyPoint, SurveyState } from '../../domain/types/survey';
import { ActionStatusList, GaugeFill, GaugeLabel, GaugeTrack, KeyName } from './ActionControls.styles';

const getSurveyText = (points: readonly SurveyPoint[]): string => {
  const active = points.find(({ state }) => state === SurveyState.SURVEYING);
  if (active) return `調査中 ${Math.round(active.progress * 100)}%`;
  // 偽の地点は数えない。残りの数と石碑の数を見比べると、偽物が混じっていると分かる
  const rest = points.filter(({ state, isDecoy }) => state !== SurveyState.DONE && !isDecoy).length;
  return rest > 0 ? `調査地点 残り${rest}` : '調査 完了';
};

export const ActionStatus: React.FC<{ player: Player; surveyPoints: readonly SurveyPoint[] }> = ({ player, surveyPoints }) => {
  const { maxGauge } = GAME_BALANCE.skill;
  const isReady = canUseSkill(player);
  const { name } = SKILLS[player.playerClass];
  return (
    <ActionStatusList>
      <GaugeTrack
        $ready={isReady}
        role="meter" aria-label="気力" aria-valuemin={0} aria-valuemax={maxGauge} aria-valuenow={player.skillGauge}
      >
        <GaugeFill $ready={isReady} $ratio={player.skillGauge / maxGauge} />
        <GaugeLabel>{isReady ? <>{name}<KeyName>[E]</KeyName></> : `気力 ${player.skillGauge}`}</GaugeLabel>
      </GaugeTrack>
      {surveyPoints.length > 0 && <span>{getSurveyText(surveyPoints)}</span>}
    </ActionStatusList>
  );
};
