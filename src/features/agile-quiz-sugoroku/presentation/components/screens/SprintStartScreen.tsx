/**
 * スプリント開始画面コンポーネント
 */
import React, { useMemo } from 'react';
import { useKeys } from '../../hooks';
import { GameStats, DerivedStats } from '../../../domain/types';
import {
  EVENTS,
  COLORS,
  getColorByThreshold,
  getInverseColorByThreshold,
} from '../../../domain/constants';
import { canRepayDebt, getRepaymentTimeLimit, repayDebt } from '../../../domain/game';
import { getComboColor } from '../../../domain/quiz';
import { AQS_IMAGES } from '../../images';
import { getNarrativeComment } from '../../../domain/narrative/character-narrative';
import { ParticleEffect } from '../ParticleEffect';
import { NarrativeComment } from '../NarrativeComment';
import {
  PageWrapper,
  Panel,
  SectionBox,
  SectionTitle,
  Button,
  HotkeyHint,
  Scanlines,
  SprintNumber,
  StatsGrid,
  StatBox,
  StatIcon,
  StatLabel,
  StatValue,
  WarningBox,
  EventListItem,
  EventListIcon,
  EventListName,
  EventListDescription,
} from '../../styles';

interface SprintStartScreenProps {
  sprint: number;
  /** 今回遊ぶスプリントの総数 */
  sprintCount: number;
  stats: GameStats;
  derived: DerivedStats;
  /** 返済を選ばないときの制限時間（秒） */
  timeLimit: number;
  visible: boolean;
  /** 開始する（repay が true なら、負債を返済してから） */
  onBegin: (repay: boolean) => void;
}

/**
 * スプリント開始画面
 */
export const SprintStartScreen: React.FC<SprintStartScreenProps> = ({
  sprint, sprintCount, stats, derived, timeLimit, visible, onBegin,
}) => {
  const canRepay = canRepayDebt(sprint, stats.debt);

  const narrative = useMemo(() => getNarrativeComment({
    sprintNumber: sprint + 1,
    phase: 'sprintStart',
    correctRate: derived.correctRate,
    debt: stats.debt,
  }, Math.random), [sprint, derived.correctRate, stats.debt]);

  const narrativeCharImg = AQS_IMAGES.characters[narrative.characterId as keyof typeof AQS_IMAGES.characters];

  useKeys((e) => {
    if (e.key === 'Enter' || e.key === ' ') onBegin(false);
    if (canRepay && e.key.toLowerCase() === 'r') onBegin(true);
  });

  return (
    <PageWrapper>
      <ParticleEffect />
      <Scanlines />
      <Panel $visible={visible}>
        <div style={{
          width: '100%', height: 120,
          backgroundImage: `url(${AQS_IMAGES.sprintStart})`,
          backgroundSize: 'cover', backgroundPosition: 'center',
          opacity: 0.3, borderRadius: 8, marginBottom: 16,
        }} />

        {/* スプリント番号表示 */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            fontSize: 10, color: COLORS.muted, letterSpacing: 3,
            fontFamily: "'JetBrains Mono', monospace",
          }}>
            SPRINT
          </div>
          <SprintNumber>
            {sprint + 1}
            <span style={{ fontSize: 22, color: COLORS.muted, fontWeight: 400 }}>
              /{sprintCount}
            </span>
          </SprintNumber>
        </div>

        {/* 2スプリント目以降はステータス表示 */}
        {sprint > 0 && (
          <SectionBox>
            <SectionTitle>STATUS</SectionTitle>
            <StatsGrid>
              <StatBox $color={getColorByThreshold(derived.correctRate, 70, 50)}>
                <StatIcon>🎯</StatIcon>
                <StatLabel>正答率</StatLabel>
                <StatValue $color={getColorByThreshold(derived.correctRate, 70, 50)}>
                  {derived.correctRate}%
                </StatValue>
              </StatBox>
              <StatBox $color={getInverseColorByThreshold(stats.debt, 10, 25)}>
                <StatIcon>⚠️</StatIcon>
                <StatLabel>負債</StatLabel>
                <StatValue $color={getInverseColorByThreshold(stats.debt, 10, 25)}>
                  {stats.debt}pt
                </StatValue>
              </StatBox>
              <StatBox $color={getComboColor(stats.maxCombo)}>
                <StatIcon>🔥</StatIcon>
                <StatLabel>Max Combo</StatLabel>
                <StatValue $color={getComboColor(stats.maxCombo)}>
                  {stats.maxCombo}
                </StatValue>
              </StatBox>
            </StatsGrid>
            {stats.debt > 15 && (
              <WarningBox>
                ⚠ 負債蓄積中 — 緊急対応の発生確率が上昇しています
              </WarningBox>
            )}
          </SectionBox>
        )}

        {/* イベント一覧 */}
        <SectionBox>
          <SectionTitle>SPRINT EVENTS</SectionTitle>
          {EVENTS.map((ev, i) => (
            <EventListItem key={i}>
              <EventListIcon>{ev.icon}</EventListIcon>
              <EventListName>{ev.name}</EventListName>
              <EventListDescription>{ev.description}</EventListDescription>
            </EventListItem>
          ))}
        </SectionBox>

        <NarrativeComment characterImage={narrativeCharImg} text={narrative.text} />

        {/* 開始ボタン */}
        <div style={{ textAlign: 'center' }}>
          <Button onClick={() => onBegin(false)} style={{ padding: '14px 44px' }}>
            ▶ Begin Sprint {sprint + 1}
            <HotkeyHint>[Enter]</HotkeyHint>
          </Button>
          {canRepay && (
            <div style={{ marginTop: 14 }}>
              <Button $color={COLORS.yellow} onClick={() => onBegin(true)} style={{ padding: '10px 24px', fontSize: 13 }}>
                🧹 負債を返済して始める
                <HotkeyHint>[R]</HotkeyHint>
              </Button>
              <div style={{ marginTop: 6, fontSize: 11, color: COLORS.muted, lineHeight: 1.7 }}>
                <div>負債が減る: {stats.debt}pt → {repayDebt(stats.debt)}pt</div>
                <div>このスプリントの制限時間が短くなる: {timeLimit}秒 → {getRepaymentTimeLimit(timeLimit)}秒</div>
              </div>
            </div>
          )}
        </div>
      </Panel>
    </PageWrapper>
  );
};
