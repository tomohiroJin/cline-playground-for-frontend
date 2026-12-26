/**
 * 灰燼の城壁 - 遠征の結果画面
 *
 * 遠征が終わったらすぐ、勝敗の見出し（`expeditionHeadline`）・遠征の道のり
 * （層ごとの決着と残った砦の体力・倒した敵の数。`expedition-journey.ts`）・強化した札・
 * 戦った面の敵の来方（Issue #244。次の遠征のデッキ選びにつなげる）・操作（デッキを組み直す／説明をもう一度見る）を出す。
 * 「説明をもう一度見る」は反復1 から持ち越した minor（5回目）を閉じる導線。
 */
import React from 'react';
import styled from 'styled-components';
import { getCardDefinition } from '../domain/cards/card-pool';
import { currentStage, type ExpeditionState } from '../domain/expedition/expedition-state';
import {
  defeatedText,
  expeditionJourney,
  journeyRowText,
  type JourneyStatus,
} from './expedition-journey';
import { StageCards } from './RoutePreview';
import { arrivalReviewText } from './stage-arrival';
import { COLORS } from './theme';
import { HEADER_CLEARANCE } from './layout-constants';

export const expeditionHeadline = (exp: ExpeditionState): string =>
  exp.outcome === 'cleared'
    ? '遠征を踏破した'
    : `遠征は層${currentStage(exp)?.tier ?? '?'} で潰えた`;

/**
 * 表示領域の枠（反復7 画面の寸法・設計書 §5）: 見出し → スクロールする本文 → 固定の操作の帯。
 * 操作がスクロールの中に入ると、画面の外へ出うる（第3版の検証 16）
 */
const Layout = styled.section`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  justify-items: center;
  gap: 12px;
  height: 100dvh;
  box-sizing: border-box;
  padding: 16px;
  padding-top: ${HEADER_CLEARANCE};
  color: ${COLORS.secondary};
  background: ${COLORS.dominant};
`;

/** 長い中身（強化した札）だけが枠の中でスクロールする */
const Body = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 0;
  overflow-y: auto;
`;

/** 遠征の道のり。層ごとに1行 */
const Journey = styled.ol`
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

/** 届かなかった層は薄くする。状態は文字でも言うので、濃さだけに頼らない */
const JourneyItem = styled.li<{ $status: JourneyStatus }>`
  opacity: ${({ $status }) => ($status === 'unreached' ? 0.6 : 1)};
  font-weight: ${({ $status }) => ($status === 'fallen' ? 700 : 400)};
`;

const Line = styled.p`
  margin: 0;
`;

/** 振り返りのカード1枚の幅の上限（px）。戦った面が1つでも中央に置く */
const REVIEW_CARD_MAX_WIDTH = 360;

/** 敵の来方の振り返り。カードは構築画面の予告と同じ（幅の広い画面では横に並ぶ） */
const ArrivalReview = styled.section<{ $cards: number }>`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: ${({ $cards }) => $cards * REVIEW_CARD_MAX_WIDTH}px;
  text-align: center;
`;

const ReviewHeading = styled.h3`
  margin: 0;
  font-size: 16px;
`;

const ReviewNote = styled.p`
  margin: 0;
  font-size: 12px;
`;

/** 操作の固定の帯 */
const ActionRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
`;

const ActionButton = styled.button`
  min-height: 44px;
  padding: 0 16px;
  background: transparent;
  color: ${COLORS.secondary};
  border: 1px solid ${COLORS.secondary};
  border-radius: 4px;
  cursor: pointer;
`;

export interface ExpeditionSummaryProps {
  expedition: ExpeditionState;
  onRebuild: () => void;
  onShowBriefing: () => void;
}

export const ARRIVAL_REVIEW_HEADING = '敵の来方';
/** 組み直すたびに次の遠征の3ステージが引き直される（DeckBuilder がシードを新しく決める） */
export const NEXT_ARRIVAL_NOTE = '次の遠征の来方は、デッキを組む画面のいちばん上に出る';

const acquiredText = (exp: ExpeditionState): string =>
  exp.acquired.length === 0
    ? 'なし'
    : exp.acquired.map(id => getCardDefinition(id).name).join('、');

export const ExpeditionSummary: React.FC<ExpeditionSummaryProps> = ({
  expedition,
  onRebuild,
  onShowBriefing,
}) => {
  const journey = expeditionJourney(expedition);
  // 決着した面だけを振り返る（届かなかった面は戦っていない）
  const foughtStages = expedition.stages.slice(0, expedition.stageResults.length);
  const fallenStage = foughtStages.find((_stage, index) => !expedition.stageResults[index]?.won);
  return (
    <Layout data-testid="ashen-rampart-expedition-summary">
      <h2>{expeditionHeadline(expedition)}</h2>
      <Body data-testid="summary-body" data-scroll-allowed="true">
        <Journey aria-label="遠征の道のり">
          {journey.rows.map(row => (
            <JourneyItem key={row.tier} $status={row.status}>
              {journeyRowText(row)}
            </JourneyItem>
          ))}
        </Journey>
        {journey.enemiesDefeated !== undefined && (
          <Line>{defeatedText(journey.enemiesDefeated)}</Line>
        )}
        <Line>強化した札: {acquiredText(expedition)}</Line>
        {foughtStages.length > 0 && (
          <ArrivalReview data-testid="arrival-review" $cards={foughtStages.length}>
            <ReviewHeading>{ARRIVAL_REVIEW_HEADING}</ReviewHeading>
            {fallenStage && <Line>{arrivalReviewText(fallenStage)}</Line>}
            <StageCards stages={foughtStages} />
            <ReviewNote>{NEXT_ARRIVAL_NOTE}</ReviewNote>
          </ArrivalReview>
        )}
      </Body>
      <ActionRow data-testid="summary-actions">
        <ActionButton type="button" onClick={onRebuild}>
          デッキを組み直す
        </ActionButton>
        <ActionButton type="button" onClick={onShowBriefing}>
          説明をもう一度見る
        </ActionButton>
      </ActionRow>
    </Layout>
  );
};
