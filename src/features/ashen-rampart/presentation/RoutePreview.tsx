/**
 * 灰燼の城壁 - この遠征で戦う3ステージの予告（反復8 測り直し・設計書 §2）
 *
 * デッキ構築画面の見出しの直後（プリセットのボタンの前）に置くパネル。
 * 3ステージを横に並べたカードにし、型（速い／重い）をバッジで見せる。
 * 高さは固定で予約し、案内文のときも変えない（シード欄の入力で下の札の一覧がずれない）。
 * 600px 未満の幅では縦に積む（そのときも固定の高さ）。
 */
import React from 'react';
import styled from 'styled-components';
import { STAGE_TEMPO_LABEL, type StageDefinition, type StageTempo } from '../domain/expedition/stage-definition';
import { COLORS } from './theme';

export const ROUTE_PREVIEW_HEADING = 'この遠征で戦うステージ（シードで変わる）';
export const ROUTE_PREVIEW_GUIDE = 'シードを数字で入れると、戦うステージが出ます';

/**
 * 型のバッジの配色。rush は暖色、late は寒色（色だけに頼らず文字も出す）。
 * COLORS.danger は危険専用なので使わない。文字と地のコントラストは両方 4.5:1 を超える。
 */
export const TEMPO_BADGE_COLORS: Readonly<Record<StageTempo, { text: string; background: string }>> = {
  rush: { text: '#ffc2a8', background: '#5a2418' },
  late: { text: '#b4d2fa', background: '#1d3558' },
};

/** 600px 未満は縦積み */
const NARROW = '@media (max-width: 599px)';

const PANEL_PADDING = 10;
const HEADING_HEIGHT = 20;
const GAP = 8;
/** 横並び: カード1枚の高さ（上段 層＋バッジ、下段 ステージ名） */
const WIDE_CARD_HEIGHT = 56;
/** 縦積み: カード1枚の高さ（1行）と間隔 */
const NARROW_CARD_HEIGHT = 32;
const NARROW_GAP = 6;
const BORDER = 1;

const WIDE_HEIGHT = BORDER * 2 + PANEL_PADDING * 2 + HEADING_HEIGHT + GAP + WIDE_CARD_HEIGHT;
const NARROW_HEIGHT =
  BORDER * 2 + PANEL_PADDING * 2 + HEADING_HEIGHT + GAP + NARROW_CARD_HEIGHT * 3 + NARROW_GAP * 2;

const Panel = styled.section`
  box-sizing: border-box;
  height: ${WIDE_HEIGHT}px;
  overflow: hidden;
  padding: ${PANEL_PADDING}px;
  border: ${BORDER}px solid ${COLORS.secondary};
  border-radius: 6px;
  background: #2a2420;
  color: ${COLORS.secondary};
  ${NARROW} {
    height: ${NARROW_HEIGHT}px;
  }
`;

const Heading = styled.h3`
  margin: 0 0 ${GAP}px;
  height: ${HEADING_HEIGHT}px;
  font-size: 14px;
  line-height: ${HEADING_HEIGHT}px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${GAP}px;
  ${NARROW} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${NARROW_GAP}px;
  }
`;

const Card = styled.div`
  box-sizing: border-box;
  height: ${WIDE_CARD_HEIGHT}px;
  padding: 6px 8px;
  overflow: hidden;
  border: 1px solid ${COLORS.grid};
  border-radius: 4px;
  background: ${COLORS.dominant};
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-areas: 'tier badge' 'name name';
  align-items: center;
  column-gap: 8px;
  ${NARROW} {
    height: ${NARROW_CARD_HEIGHT}px;
    padding: 4px 8px;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: 'tier name badge';
  }
`;

const Tier = styled.span`
  grid-area: tier;
  font-size: 12px;
  font-weight: 700;
  color: ${COLORS.opportunity};
`;

const Name = styled.span`
  grid-area: name;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Badge = styled.span<{ $tempo: StageTempo }>`
  grid-area: badge;
  justify-self: end;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
  background: ${(p) => TEMPO_BADGE_COLORS[p.$tempo].background};
  color: ${(p) => TEMPO_BADGE_COLORS[p.$tempo].text};
`;

const Guide = styled.p`
  margin: 0;
  font-size: 14px;
  line-height: ${WIDE_CARD_HEIGHT}px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const RoutePreview: React.FC<{ stages: readonly StageDefinition[] | undefined }> = ({ stages }) => (
  <Panel data-testid="route-preview">
    <Heading>{ROUTE_PREVIEW_HEADING}</Heading>
    {stages === undefined ? (
      <Guide>{ROUTE_PREVIEW_GUIDE}</Guide>
    ) : (
      <Cards>
        {stages.map((stage) => (
          <Card key={stage.id} data-testid="route-preview-row" data-tempo={stage.tempo}>
            <Tier>層{stage.tier}</Tier>{' '}
            <Name>{stage.name}</Name>{' '}
            <Badge data-testid="route-preview-badge" data-tempo={stage.tempo} $tempo={stage.tempo}>
              {STAGE_TEMPO_LABEL[stage.tempo]}
            </Badge>
          </Card>
        ))}
      </Cards>
    )}
  </Panel>
);
