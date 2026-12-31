/**
 * 灰燼の城壁 - この遠征で戦う3ステージの予告（反復8 測り直し・設計書 §2。Issue #244 で来方を絵にした）
 *
 * デッキ構築画面の見出しの直後（プリセットのボタンの前）に置くパネル。
 * 3ステージを横に並べたカードにし、型（速い／重い）のバッジと、来方の絵を見せる。
 * 絵は「左に序盤の敵・右に後半の敵・間に体力の割合の帯」で、台本から導出する。
 * 高さは固定で予約する（下の札の一覧がずれない）。
 * 600px 未満の幅では縦に積む（そのときも固定の高さ）。
 *
 * カードの並び（StageCards）は結果画面の振り返りでも使う。同じ絵なので、予告と見比べられる。
 */
import React from 'react';
import styled from 'styled-components';
import { STAGE_TEMPO_LABEL, type StageDefinition, type StageTempo } from '../domain/expedition/stage-definition';
import { LIFE_INITIAL } from '../domain/combat/combat-state';
import {
  ALL_ROUTE_KEYS,
  clearedRouteCount,
  routeKeyOf,
  type RouteRecords,
} from '../domain/expedition/route-record';
import { ArtIcon } from './art/ArtIcon';
import { enemyArtOf } from './art/enemy-art';
import { arrivalText, stageArrivalOf } from './stage-arrival';
import { COLORS } from './theme';

export const ROUTE_PREVIEW_HEADING = 'この遠征で戦うステージ';
/** 絵の読み方と、何のために見るか。360px 幅でも1行に収まる長さにする */
export const ROUTE_PREVIEW_LEAD = '左が序盤、右が後半。敵の来方に合わせて組もう';

/** 再戦で構築へ戻ったときのリード（Issue #460） */
export const REMATCH_LEAD = '前回と同じ敵。札は混ぜ直すので、引く順は変わる';

/** 踏破の印の1行。並びの数と、この並びで残した砦の体力の最高 */
export const routeRecordText = (records: RouteRecords, stages: readonly StageDefinition[]): string => {
  const best = records[routeKeyOf(stages)];
  const current = best === undefined ? 'この並びは未踏破' : `この並びは最高で砦 ${best} / ${LIFE_INITIAL}`;
  return `${ALL_ROUTE_KEYS.length}通り中${clearedRouteCount(records)}つ踏破。${current}`;
};

/**
 * 型のバッジの配色。rush は暖色、late は寒色（色だけに頼らず文字も出す）。
 * COLORS.danger は危険専用なので使わない。文字と地のコントラストは両方 4.5:1 を超える。
 * 来方の帯も同じ組の文字色で塗る（序盤=暖色・後半=寒色）
 */
export const TEMPO_BADGE_COLORS: Readonly<Record<StageTempo, { text: string; background: string }>> = {
  rush: { text: '#ffc2a8', background: '#5a2418' },
  late: { text: '#b4d2fa', background: '#1d3558' },
};

/** 600px 未満は縦積み */
const NARROW = '@media (max-width: 599px)';

const PANEL_PADDING = 10;
const HEADING_HEIGHT = 22;
const LEAD_HEIGHT = 18;
const GAP = 8;
/** カード1枚の高さ（上段 層・ステージ名・バッジ、下段 来方の絵） */
const CARD_HEIGHT = 60;
const NARROW_GAP = 6;
const BORDER = 1;

const WIDE_HEIGHT = BORDER * 2 + PANEL_PADDING * 2 + HEADING_HEIGHT + LEAD_HEIGHT * 2 + GAP + CARD_HEIGHT;
const NARROW_HEIGHT =
  BORDER * 2 + PANEL_PADDING * 2 + HEADING_HEIGHT + LEAD_HEIGHT * 2 + GAP + CARD_HEIGHT * 3 + NARROW_GAP * 2;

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
  margin: 0;
  height: ${HEADING_HEIGHT}px;
  font-size: 16px;
  line-height: ${HEADING_HEIGHT}px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Lead = styled.p`
  margin: 0;
  height: ${LEAD_HEIGHT}px;
  font-size: 12px;
  line-height: ${LEAD_HEIGHT}px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const RecordLine = styled(Lead)`
  margin-bottom: ${GAP}px;
  color: ${COLORS.opportunity};
`;

const Cards = styled.div<{ $count: number }>`
  display: grid;
  grid-template-columns: repeat(${(p) => p.$count}, minmax(0, 1fr));
  text-align: left;
  gap: ${GAP}px;
  ${NARROW} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${NARROW_GAP}px;
  }
`;

const Card = styled.div`
  box-sizing: border-box;
  height: ${CARD_HEIGHT}px;
  padding: 5px 8px;
  overflow: hidden;
  border: 1px solid ${COLORS.grid};
  border-radius: 4px;
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'tier name badge' 'arrival arrival arrival';
  align-items: center;
  column-gap: 8px;
`;

/** 敵の絵1つの大きさ・間隔と、片側に並ぶ最大の種類数（帯の幅を3枚で揃えるために両側を同じ幅で取る） */
const ENEMY_ICON_SIZE = 18;
const ENEMY_ICON_GAP = 1;
const MAX_ENEMY_KINDS_PER_SIDE = 5;
const SIDE_WIDTH = ENEMY_ICON_SIZE * MAX_ENEMY_KINDS_PER_SIDE + ENEMY_ICON_GAP * (MAX_ENEMY_KINDS_PER_SIDE - 1);

/** 来方の絵: 序盤の敵｜割合の帯｜後半の敵 */
const Arrival = styled.div`
  grid-area: arrival;
  display: grid;
  grid-template-columns: ${SIDE_WIDTH}px minmax(0, 1fr) ${SIDE_WIDTH}px;
  align-items: center;
  column-gap: 6px;
`;

const Enemies = styled.span<{ $side: 'early' | 'late' }>`
  display: flex;
  justify-content: ${(p) => (p.$side === 'early' ? 'flex-end' : 'flex-start')};
  gap: ${ENEMY_ICON_GAP}px;
`;

const EnemyIcon = styled.span`
  flex: 0 0 auto;
  width: ${ENEMY_ICON_SIZE}px;
  height: ${ENEMY_ICON_SIZE}px;
`;

const ShareBar = styled.span`
  display: flex;
  gap: 2px;
  height: 12px;
`;

const Share = styled.span<{ $tempo: StageTempo; $percent: number }>`
  flex: ${(p) => p.$percent} 0 0;
  border-radius: 2px;
  background: ${(p) => TEMPO_BADGE_COLORS[p.$tempo].text};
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

const EnemyIcons: React.FC<{ ids: readonly string[]; side: 'early' | 'late' }> = ({ ids, side }) => (
  <Enemies $side={side}>
    {ids.map((id) => (
      <EnemyIcon key={id}>
        <ArtIcon art={enemyArtOf(id)} artId={id} />
      </EnemyIcon>
    ))}
  </Enemies>
);

const StageArrivalPicture: React.FC<{ stage: StageDefinition }> = ({ stage }) => {
  const arrival = stageArrivalOf(stage.waves);
  return (
    <Arrival role="img" aria-label={arrivalText(arrival)}>
      <EnemyIcons ids={arrival.earlyEnemyIds} side="early" />
      <ShareBar>
        <Share $tempo="rush" $percent={arrival.earlyPercent} />
        <Share $tempo="late" $percent={arrival.latePercent} />
      </ShareBar>
      <EnemyIcons ids={arrival.lateEnemyIds} side="late" />
    </Arrival>
  );
};

/** ステージのカードの並び（予告と、結果画面の振り返りで使う） */
export const StageCards: React.FC<{ stages: readonly StageDefinition[] }> = ({ stages }) => (
  <Cards $count={stages.length}>
    {stages.map((stage) => (
      <Card key={stage.id} data-testid="route-preview-row" data-tempo={stage.tempo}>
        <Tier>層{stage.tier}</Tier>{' '}
        <Name>{stage.name}</Name>{' '}
        <Badge data-testid="route-preview-badge" data-tempo={stage.tempo} $tempo={stage.tempo}>
          {STAGE_TEMPO_LABEL[stage.tempo]}
        </Badge>
        <StageArrivalPicture stage={stage} />
      </Card>
    ))}
  </Cards>
);

interface RoutePreviewProps {
  stages: readonly StageDefinition[];
  records?: RouteRecords;
  /** 前の遠征と同じ敵の並びに挑み直すところか */
  isRematch?: boolean;
}

export const RoutePreview: React.FC<RoutePreviewProps> = ({ stages, records = {}, isRematch = false }) => (
  <Panel data-testid="route-preview">
    <Heading>{ROUTE_PREVIEW_HEADING}</Heading>
    <Lead>{isRematch ? REMATCH_LEAD : ROUTE_PREVIEW_LEAD}</Lead>
    <RecordLine data-testid="route-record">{routeRecordText(records, stages)}</RecordLine>
    <StageCards stages={stages} />
  </Panel>
);
