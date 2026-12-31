/**
 * ゲームHUDコンポーネント
 * ダメージオーバーレイ、タイマー、HPバー、レベル、ステータス表示等
 */
import React from 'react';
import {
  DamageOverlay,
  TimerDisplay,
  StageIndicator,
  HPBarContainer,
  HPBarFill,
  HPBarText,
  LevelBadge,
  ExperienceBar,
  ExperienceBarFill,
  StatsDisplay,
  StatRow,
  StatLabel,
  StatValue,
  PendingPointsBadge,
  PendingPointsCount,
  EnhanceButtonText,
  KeyIndicator,
  KeyIcon,
  MapToggleButton,
  HelpButton,
  KeyRequiredMessage,
  KeyRequiredHint,
  TopRightControls,
  TopLeftStatus,
  TopRightStatus,
} from '../IpnePage.styles';
import { Player } from '../../domain/types/player';
import { KILL_COUNT_TABLE, getNextKillsRequired } from '../../domain/services/progression-service';
import { StageNumber } from '../../domain/types/stage';
import { GameTimer } from '../../domain/types/feedback';
import { getElapsedTime, formatTimeShort } from '../../application/services/timer-service';
import type { SurveyPoint } from '../../domain/types/survey';
import { ActionStatus } from './ActionStatus';
import { HelpOverlayComponent } from './GameModals';

/** GameHUD の Props 定義 */
export interface GameHUDProps {
  player: Player;
  surveyPoints: readonly SurveyPoint[];
  lastDamageAt: number;
  renderTime: number;
  timer: GameTimer;
  currentStage?: StageNumber;
  maxLevel: number;
  pendingLevelPoints: number;
  onOpenLevelUpModal: () => void;
  onMapToggle: () => void;
  showHelp: boolean;
  onHelpToggle: () => void;
  onPauseToggle: () => void;
  showKeyRequiredMessage: boolean;
}

/**
 * ゲームHUDコンポーネント
 * HP、レベル、ステータス、ボタン等の情報表示を担当
 */
export const GameHUD: React.FC<GameHUDProps> = ({
  player,
  surveyPoints,
  lastDamageAt,
  renderTime,
  timer,
  currentStage,
  maxLevel,
  pendingLevelPoints,
  onOpenLevelUpModal,
  onMapToggle,
  showHelp,
  onHelpToggle,
  onPauseToggle,
  showKeyRequiredMessage,
}) => {
  const hpRatio = player.maxHp === 0 ? 0 : player.hp / player.maxHp;
  const hpColor = hpRatio > 0.66 ? '#22c55e' : hpRatio > 0.33 ? '#facc15' : '#ef4444';
  const currentElapsed = getElapsedTime(timer, renderTime);

  return (
    <>
      <DamageOverlay $visible={renderTime - lastDamageAt < 150} />
      <TimerDisplay>{formatTimeShort(currentElapsed)}</TimerDisplay>
      {currentStage && <StageIndicator>STAGE {currentStage}</StageIndicator>}
      <TopLeftStatus>
        <HPBarContainer>
          <HPBarFill $ratio={hpRatio} $color={hpColor} />
          <HPBarText>
            HP {player.hp}/{player.maxHp}
          </HPBarText>
        </HPBarContainer>
        <ExperienceBar>
          <ExperienceBarFill
            $ratio={
              player.level >= maxLevel
                ? 1
                : (player.killCount - (KILL_COUNT_TABLE[player.level] || 0)) /
                  Math.max(1, getNextKillsRequired(player.level, player.killCount) + (player.killCount - (KILL_COUNT_TABLE[player.level] || 0)))
            }
          />
        </ExperienceBar>
        <ActionStatus player={player} surveyPoints={surveyPoints} />
      </TopLeftStatus>
      <TopRightStatus>
        <TopRightControls>
          <PendingPointsBadge
            $hasPoints={pendingLevelPoints > 0}
            onClick={onOpenLevelUpModal}
            aria-label={pendingLevelPoints > 0 ? `未割り振りポイント: ${pendingLevelPoints}` : '未割り振りポイントなし'}
          >
            <PendingPointsCount $hasPoints={pendingLevelPoints > 0}>
              ★ {pendingLevelPoints}
            </PendingPointsCount>
            <EnhanceButtonText $hasPoints={pendingLevelPoints > 0}>
              強化
            </EnhanceButtonText>
          </PendingPointsBadge>
          <KeyIndicator $hasKey={player.hasKey} aria-label={player.hasKey ? '鍵を所持' : '鍵未所持'}>
            <KeyIcon $hasKey={player.hasKey}>🔑</KeyIcon>
          </KeyIndicator>
          <HelpButton onClick={onHelpToggle} aria-label="ヘルプ表示">
            H
          </HelpButton>
          <HelpButton onClick={onPauseToggle} aria-label="一時停止">
            ❚❚
          </HelpButton>
          <MapToggleButton onClick={onMapToggle} aria-label="マップ表示切替">
            🗺️
          </MapToggleButton>
        </TopRightControls>
        <LevelBadge>Lv.{player.level}</LevelBadge>
        <StatsDisplay>
          <StatRow>
            <StatLabel>攻撃力</StatLabel>
            <StatValue>{player.stats.attackPower}</StatValue>
          </StatRow>
          <StatRow>
            <StatLabel>攻撃距離</StatLabel>
            <StatValue>{player.stats.attackRange}</StatValue>
          </StatRow>
          <StatRow>
            <StatLabel>移動速度</StatLabel>
            <StatValue>{player.stats.moveSpeed}</StatValue>
          </StatRow>
          <StatRow>
            <StatLabel>攻撃速度</StatLabel>
            <StatValue>{player.stats.attackSpeed.toFixed(1)}</StatValue>
          </StatRow>
          <StatRow>
            <StatLabel>回復ボーナス</StatLabel>
            <StatValue>+{player.stats.healBonus}</StatValue>
          </StatRow>
          <StatRow>
            <StatLabel>撃破数</StatLabel>
            <StatValue>{player.killCount}</StatValue>
          </StatRow>
        </StatsDisplay>
      </TopRightStatus>
      {showHelp && <HelpOverlayComponent onClose={onHelpToggle} />}
      {showKeyRequiredMessage && (
        <KeyRequiredMessage>
          🔑 鍵が必要です
          <KeyRequiredHint>迷宮で拾うか、ボスを倒すと手に入ります</KeyRequiredHint>
        </KeyRequiredMessage>
      )}
    </>
  );
};
