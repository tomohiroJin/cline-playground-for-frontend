/**
 * ゲームHUDコンポーネント
 * ダメージオーバーレイ、タイマー、HPバー、レベル、ステータス表示等
 */
import React from 'react';
import {
  DamageOverlay,
  ExperienceBar,
  ExperienceBarFill,
  HPBarContainer,
  HPBarFill,
  HPBarText,
  KeyIndicator,
  KeyRequiredHint,
  KeyRequiredMessage,
  LevelMark,
  SideStats,
  StageBanner,
  StageName,
  StageTime,
  TerminalButton,
  TerminalButtons,
  TerminalPanel,
  UpgradeButton,
  VitalsPanel,
} from './GameHUD.styles';
import { HelpGlyph, KeyGlyph, MapGlyph, PauseGlyph } from './HudIcons';
import { KeyGuide } from './KeyGuide';
import { PlayerStatList } from './PlayerStatList';
import { getStageConfig } from '../../domain/config/stage-config';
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

/** 次のレベルまでの進み具合（0〜1） */
const getExperienceRatio = ({ level, killCount }: Player, maxLevel: number): number => {
  if (level >= maxLevel) return 1;
  const gained = killCount - (KILL_COUNT_TABLE[level] || 0);
  return gained / Math.max(1, getNextKillsRequired(level, killCount) + gained);
};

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
  const hpColor = hpRatio > 0.66 ? '#3fae7a' : hpRatio > 0.33 ? '#d99a2b' : '#d9402f';
  const choiceCount = pendingLevelPoints + player.pendingInsights;
  const currentElapsed = getElapsedTime(timer, renderTime);

  return (
    <>
      <DamageOverlay $visible={renderTime - lastDamageAt < 150} />
      <StageBanner>
        {currentStage && <StageName>{getStageConfig(currentStage).name}</StageName>}
        <StageTime>{formatTimeShort(currentElapsed)}</StageTime>
      </StageBanner>
      <VitalsPanel>
        <LevelMark><small>Lv.</small>{player.level}</LevelMark>
        <HPBarContainer>
          <HPBarFill $ratio={hpRatio} $color={hpColor} />
          <HPBarText>HP {player.hp}/{player.maxHp}</HPBarText>
        </HPBarContainer>
        <ExperienceBar>
          <ExperienceBarFill $ratio={getExperienceRatio(player, maxLevel)} />
        </ExperienceBar>
        <ActionStatus player={player} surveyPoints={surveyPoints} />
      </VitalsPanel>
      <TerminalPanel>
        <TerminalButtons>
          <UpgradeButton
            $hasPoints={choiceCount > 0}
            onClick={onOpenLevelUpModal}
            aria-label={choiceCount > 0 ? `未割り振りポイント: ${choiceCount}` : '未割り振りポイントなし'}
          >
            ★ {choiceCount} 強化
          </UpgradeButton>
          <KeyIndicator $hasKey={player.hasKey} role="img" aria-label={player.hasKey ? '鍵を所持' : '鍵未所持'}>
            <KeyGlyph />
          </KeyIndicator>
          <TerminalButton onClick={onHelpToggle} aria-label="ヘルプ表示"><HelpGlyph /></TerminalButton>
          <TerminalButton onClick={onPauseToggle} aria-label="一時停止"><PauseGlyph /></TerminalButton>
          <TerminalButton onClick={onMapToggle} aria-label="マップ表示切替"><MapGlyph /></TerminalButton>
        </TerminalButtons>
        <SideStats>
          <PlayerStatList player={player} />
          <KeyGuide player={player} now={renderTime} />
        </SideStats>
      </TerminalPanel>
      {showHelp && <HelpOverlayComponent onClose={onHelpToggle} />}
      {showKeyRequiredMessage && (
        <KeyRequiredMessage>
          鍵が必要です
          <KeyRequiredHint>
            {currentStage && getStageConfig(currentStage).isKeyHeldByGuardian
              ? '中枢の番人を倒すと手に入ります' : '迷宮で拾うか、番人を倒すと手に入ります'}
          </KeyRequiredHint>
        </KeyRequiredMessage>
      )}
    </>
  );
};
