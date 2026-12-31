/**
 * スプリント開始画面コンポーネント
 */
import React, { useMemo } from 'react';
import { isOnControl, useKeys } from '../../hooks';
import { GameStats, DerivedStats, Difficulty } from '../../../domain/types';
import {
  EVENTS,
  COLORS,
  getColorByThreshold,
  getInverseColorByThreshold,
} from '../../../domain/constants';
import { canRepayDebt, getEmergencyRate, repayDebt, REPAYING_ANSWER_VALUE } from '../../../domain/game';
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
  /** 難易度（緊急対応の起きやすさに使う） */
  difficulty: Difficulty;
  visible: boolean;
  /** 開始する（repay が true なら、負債を返済してから） */
  onBegin: (repay: boolean) => void;
  /** このスプリントの物語を読む（物語があるときだけ） */
  onReadStory?: () => void;
}

/** 確率を整数の % にする */
const toPercent = (rate: number): string => `${Math.round(rate * 100)}%`;

/**
 * スプリント開始画面
 */
export const SprintStartScreen: React.FC<SprintStartScreenProps> = ({
  sprint, sprintCount, stats, derived, difficulty, visible, onBegin, onReadStory,
}) => {
  const canRepay = canRepayDebt(sprint, stats.debt);
  const isFirst = sprint === 0;
  const emergencyRate = toPercent(getEmergencyRate(sprint, stats.debt, difficulty));

  const narrative = useMemo(() => getNarrativeComment({
    sprintNumber: sprint + 1,
    phase: 'sprintStart',
    correctRate: derived.correctRate,
    debt: stats.debt,
  }, Math.random), [sprint, derived.correctRate, stats.debt]);

  const narrativeCharImg = AQS_IMAGES.characters[narrative.characterId as keyof typeof AQS_IMAGES.characters];

  useKeys((e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !isOnControl(e)) onBegin(false);
    if (canRepay && e.key.toLowerCase() === 'r') onBegin(true);
  });

  return (
    <PageWrapper>
      <ParticleEffect />
      <Scanlines />
      <Panel $visible={visible}>
        <div style={{
          width: '100%', height: isFirst ? 120 : 48,
          backgroundImage: `url(${AQS_IMAGES.sprintStart})`,
          backgroundSize: 'cover', backgroundPosition: 'center',
          opacity: 0.3, borderRadius: 8, marginBottom: isFirst ? 16 : 10,
        }} />

        {/* スプリント番号表示 */}
        <div style={{ textAlign: 'center', marginBottom: isFirst ? 28 : 14 }}>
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
        {!isFirst && (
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
                ⚠ 負債蓄積中 — 緊急対応が起きる確率 {emergencyRate}
              </WarningBox>
            )}
          </SectionBox>
        )}

        {/* 開始ボタン。返済の選択に気づけるよう、工程の一覧より上に置く */}
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <Button onClick={() => onBegin(false)} style={{ padding: '14px 44px' }}>
            ▶ Begin Sprint {sprint + 1}
            <HotkeyHint>[Enter]</HotkeyHint>
          </Button>
          {canRepay && (
            <div style={{ marginTop: 10 }}>
              <Button $color={COLORS.yellow} onClick={() => onBegin(true)} style={{ padding: '10px 24px', fontSize: 13 }}>
                🧹 負債を返済して始める
                <HotkeyHint>[R]</HotkeyHint>
              </Button>
              <div style={{ marginTop: 6, fontSize: 11, color: COLORS.muted, lineHeight: 1.7 }}>
                <div>負債が減る: {stats.debt}pt → {repayDebt(stats.debt)}pt</div>
                <div>緊急対応が起きる確率: {emergencyRate} → {toPercent(getEmergencyRate(sprint, repayDebt(stats.debt), difficulty))}</div>
                <div>代わりに、このスプリントの正解は{REPAYING_ANSWER_VALUE * 10}割の評価になる</div>
              </div>
            </div>
          )}
        </div>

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

        {onReadStory && (
          <div style={{ textAlign: 'center' }}>
            <Button $color={COLORS.muted} onClick={onReadStory} style={{ padding: '8px 24px', fontSize: 11 }}>
              📖 物語を読む
            </Button>
          </div>
        )}
      </Panel>
    </PageWrapper>
  );
};
