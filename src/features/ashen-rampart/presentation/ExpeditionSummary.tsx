/**
 * 灰燼の城壁 - 遠征の結果画面
 *
 * 遠征が終わったらすぐ、勝敗の見出し（`expeditionHeadline`）・強化した札・
 * 操作（デッキを組み直す／説明をもう一度見る）を出す。
 * 「説明をもう一度見る」は反復1 から持ち越した minor（5回目）を閉じる導線。
 */
import React from 'react';
import styled from 'styled-components';
import { getCardDefinition } from '../domain/cards/card-pool';
import { currentStage, type ExpeditionState } from '../domain/expedition/expedition-state';
import { COLORS } from './theme';
import { HEADER_CLEARANCE } from './layout-constants';

export const expeditionHeadline = (exp: ExpeditionState): string =>
  exp.outcome === 'cleared' ? '遠征を踏破した' : `遠征は層${currentStage(exp)?.tier ?? '?'} で潰えた`;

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

const acquiredText = (exp: ExpeditionState): string =>
  exp.acquired.length === 0 ? 'なし' : exp.acquired.map((id) => getCardDefinition(id).name).join('、');

export const ExpeditionSummary: React.FC<ExpeditionSummaryProps> = ({ expedition, onRebuild, onShowBriefing }) => (
  <Layout data-testid="ashen-rampart-expedition-summary">
    <h2>{expeditionHeadline(expedition)}</h2>
    <Body data-testid="summary-body" data-scroll-allowed="true">
      <p>強化した札: {acquiredText(expedition)}</p>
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
