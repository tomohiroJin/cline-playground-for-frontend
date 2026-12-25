// エンディング（spec §6.7）
//
// 黒背景 → 独白 3 画面 → THANK YOU FOR PLAYING → ステージ記録 + ランク集計。
// キーかタップで先へ進み、Esc で飛ばす。2 回目以降は 4 倍の速さで進む。
// 記録の画面は、ボタンを押すまで出しておく。

import React, { useEffect, useState, useCallback, useRef } from 'react';
import styled, { keyframes, css } from 'styled-components';
import type { Stage } from '../../../domain/race/stage';
import type { CampaignProgress, StageRecords } from '../../../domain/race/campaign-progress';
import { getRecords } from '../../../domain/race/campaign-progress';
import type { CampaignDifficulty } from '../../../domain/race/difficulty';
import type { StageRank } from '../../../domain/race/rank';
import { rankGlyph } from '../../../domain/race/rank';
import { formatTimeMS } from '../../../domain/race/time-format';
import { Overlay, PrimaryButton, TOKENS } from './campaign-styles';

const MONOLOGUE_LINES = [
  '風の温度が、最初のステージとは違っていた。',
  '夜明けは、まだ来ない。',
  'だが、お前と走ったこの道は、確かに東を向いていた。',
] as const;

const fadeIn = keyframes`
  0% { opacity: 0; }
  100% { opacity: 1; }
`;

const Container = styled.div`
  background: ${TOKENS.bgPrimary};
  color: ${TOKENS.textPrimary};
  font-family: ${TOKENS.fontJpNarrative};
  text-align: center;
  padding: clamp(16px, 5vw, 48px);
  box-sizing: border-box;
  width: min(600px, 100vw);
  max-height: 100vh;
  overflow-y: auto;
  animation: ${css`${fadeIn} 0.6s ease-in`};
`;

const MonologueText = styled.p`
  font-size: 18px;
  line-height: 1.8;
  letter-spacing: 1px;
  margin: 0;
`;

const ThankYou = styled.h2`
  font-family: ${TOKENS.fontEnPixel};
  font-size: 32px;
  color: ${TOKENS.accentGold};
  letter-spacing: 4px;
  margin: 24px 0;
`;

const RankSummary = styled.div`
  font-family: ${TOKENS.fontEnPixel};
  font-size: 14px;
  margin: 16px 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
`;

const RankSummaryRow = styled.div<{ $rank: StageRank }>`
  color: ${(p) =>
    p.$rank === 'GOLD'
      ? TOKENS.accentGold
      : p.$rank === 'SILVER'
        ? TOKENS.accentSilver
        : TOKENS.accentBronze};
`;

const StageList = styled.ul`
  list-style: none;
  padding: 0;
  margin: 16px 0;
  font-family: ${TOKENS.fontEnPixel};
  font-size: 12px;
`;

const StageRow = styled.li<{ $rank: StageRank }>`
  display: flex;
  justify-content: space-between;
  padding: 4px 12px;
  color: ${(p) => (p.$rank === 'NONE' ? TOKENS.textSecondary : TOKENS.textPrimary)};
`;

const SkipHint = styled.div`
  position: fixed;
  bottom: 24px;
  right: 24px;
  font-size: 12px;
  color: ${TOKENS.textSecondary};
  font-family: ${TOKENS.fontEnPixel};
`;

const Message = styled.p`
  font-size: 14px;
  line-height: 1.8;
  color: ${TOKENS.accentGold};
  margin: 0 0 16px;
`;

export type EndingPhase =
  | 'monologue-1'
  | 'monologue-2'
  | 'monologue-3'
  | 'thank-you'
  | 'credits';

const PHASE_ORDER: EndingPhase[] = [
  'monologue-1',
  'monologue-2',
  'monologue-3',
  'thank-you',
  'credits',
];

/**
 * フェーズごとの自動進行までの時間（ms）。null は「自動進行しない」。
 * S7 対応: テーブル駆動で switch を排除し可読性向上。
 */
const PHASE_DURATIONS_MS: Record<EndingPhase, number | null> = {
  'monologue-1': 3000,
  'monologue-2': 3000,
  'monologue-3': 3000,
  'thank-you': 2000,
  credits: null,
};

export interface EndingScreenFullProps {
  readonly stages: readonly Stage[];
  readonly progress: CampaignProgress;
  /** 既視 (2 回目以降) なら 4× 早送り */
  readonly isReplay: boolean;
  /** どちらの難易度を全クリアしたか（既定は NORMAL） */
  readonly difficulty?: CampaignDifficulty;
  readonly onComplete: () => void;
}

const countByRank = (records: StageRecords, rank: StageRank): number =>
  Object.values(records).filter((r) => r.rank === rank).length;

export const EndingScreenFull: React.FC<EndingScreenFullProps> = ({
  stages,
  progress,
  isReplay,
  difficulty = 'NORMAL',
  onComplete,
}) => {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const phase = PHASE_ORDER[phaseIdx];
  const speedMul = isReplay ? 4 : 1;

  const advance = useCallback(() => {
    setPhaseIdx((i) => Math.min(i + 1, PHASE_ORDER.length - 1));
  }, []);

  // 自動進行（テーブル駆動・S7 対応）
  useEffect(() => {
    const duration = PHASE_DURATIONS_MS[phase];
    if (duration === null) return;
    const id = window.setTimeout(advance, duration / speedMul);
    return () => window.clearTimeout(id);
  }, [phase, speedMul, advance]);

  // Esc / クリックでスキップ。リスナーは安定化（R7 対応）。
  // onComplete は ref 経由で参照することで、毎レンダリングのリスナー再登録を避ける。
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // 1つ前の画面で押したキーが届いた時や、押しっぱなしの繰り返しでは進めない
      if (e.defaultPrevented || e.repeat) return;
      if (e.key === 'Escape') {
        onCompleteRef.current();
        return;
      }
      if (phase === 'credits') return;
      // 止めないと、次に出る記録の画面のボタンが同じ Enter で押される
      if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
      advance();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [advance, phase]);

  const records = getRecords(progress, difficulty);
  const goldCount = countByRank(records, 'GOLD');
  const silverCount = countByRank(records, 'SILVER');
  const bronzeCount = countByRank(records, 'BRONZE');

  if (phase === 'monologue-1' || phase === 'monologue-2' || phase === 'monologue-3') {
    const idx = phase === 'monologue-1' ? 0 : phase === 'monologue-2' ? 1 : 2;
    return (
      <Overlay role="dialog" aria-label="エンディング独白" onClick={advance}>
        <Container>
          <MonologueText>{MONOLOGUE_LINES[idx]}</MonologueText>
        </Container>
        <SkipHint>▶ TAP / KEY: つぎへ　ESC: とばす</SkipHint>
      </Overlay>
    );
  }

  if (phase === 'thank-you') {
    return (
      <Overlay role="dialog" aria-label="エンディング感謝" onClick={advance}>
        <Container>
          <ThankYou>THANK YOU FOR PLAYING</ThankYou>
        </Container>
      </Overlay>
    );
  }

  return (
    <Overlay role="dialog" aria-label="クレジット">
      <Container>
        <RankSummary>
          <RankSummaryRow $rank="GOLD">{rankGlyph('GOLD')} GOLD × {goldCount}</RankSummaryRow>
          <RankSummaryRow $rank="SILVER">{rankGlyph('SILVER')} SILVER × {silverCount}</RankSummaryRow>
          <RankSummaryRow $rank="BRONZE">{rankGlyph('BRONZE')} BRONZE × {bronzeCount}</RankSummaryRow>
        </RankSummary>
        <StageList aria-label="ステージ記録">
          {stages.map((s) => {
            const r = records[s.id];
            return (
              <StageRow key={s.id} $rank={r.rank}>
                <span>{s.numberLabel} {s.title}</span>
                <span>
                  {r.bestTimeSec !== undefined ? formatTimeMS(r.bestTimeSec) : '--:--'}
                  {' '}{rankGlyph(r.rank)}
                </span>
              </StageRow>
            );
          })}
        </StageList>
        <Message>
          {difficulty === 'HARD'
            ? 'HARD の全ステージを走り切りました。'
            : 'ステージセレクトで HARD を選べます。'}
        </Message>
        <PrimaryButton onClick={onComplete} autoFocus>BACK TO STAGE SELECT</PrimaryButton>
      </Container>
    </Overlay>
  );
};
