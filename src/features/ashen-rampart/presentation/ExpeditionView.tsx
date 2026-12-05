/**
 * 灰燼の城壁 - 遠征の画面遷移（反復7 段階1・設計書 §3.2）
 *
 * ブリーフィング → [ステージ → 獲得3択]×2 → ステージ3 → 結果。
 * 敗北したステージからは結果へ直行する。遷移の判断はすべて useExpedition の
 * `expedition.phase` に従い、この部品は分岐して描くだけにする。
 */
import React, { useState } from 'react';
import styled from 'styled-components';
import { nextWavePreview } from './wave-preview';
import { stagePreviewOf } from './stage-preview';
import { useExpedition } from './useExpedition';
import { StageView } from './StageView';
import { ExpeditionBar } from './ExpeditionBar';
import { OfferChoice } from './OfferChoice';
import { ExpeditionSummary } from './ExpeditionSummary';
import { StartOverlay } from './StartOverlay';
import { markBriefingSeen, readBriefingSeen } from './briefing-seen';
import { currentStage } from '../domain/expedition/expedition-state';
import { COLORS } from './theme';
import { HEADER_CLEARANCE } from './layout-constants';

interface Props {
  cards: string[];
  seed: number;
  onRetry: () => void;
  onRebuild: () => void;
}

/** ラン開始前（tick 0 より前）を表す。先頭の非空ウェーブが選ばれる（旧 FIRST_WAVE_PREVIEW と同じ） */
const BEFORE_START_TICK = -1;

/**
 * 獲得3択画面のレイアウト（最終レビュー指摘 Important I1）
 *
 * これまで帯と3択をむき出しのフラグメントで返していたため、
 * StageView/ExpeditionSummary と違って上部余白（HEADER_CLEARANCE）と
 * 背景（COLORS.dominant）を持たなかった。結果、固定表示の
 * FloatingHomeButton（top:12px, left:12px, 40x40px）が「層 n / 3」に
 * 重なり、ステージ画面 → 獲得画面の切り替え時にサイトの背景グラデーションが
 * 一瞬見えていた（layout-constants.ts 参照）。
 */
const OfferLayout = styled.div`
  /* 表示領域の枠に入れる（反復7 画面の寸法・設計書 §5）。収まらない中身は枠の中でスクロールする */
  height: 100dvh;
  box-sizing: border-box;
  overflow-y: auto;
  padding-top: ${HEADER_CLEARANCE};
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
`;

export const ExpeditionView: React.FC<Props> = ({ cards, seed, onRetry, onRebuild }) => {
  const game = useExpedition({ cards, seed });
  const [isBriefingShown, setIsBriefingShown] = useState(() => !readBriefingSeen());
  const { expedition } = game;
  const stage = currentStage(expedition);

  const firstStage = expedition.stages[0];
  const briefing = isBriefingShown ? (
    <StartOverlay
      preview={nextWavePreview(
        { waves: firstStage?.waves ?? [], tick: BEFORE_START_TICK },
        firstStage?.map.laneNames ?? []
      )}
      onStart={() => {
        markBriefingSeen();
        setIsBriefingShown(false);
      }}
    />
  ) : null;

  // 結果画面は説明を開いている間もマウントしたままにする。外すと振り返りの
  // 記録済み状態が消え、閉じた後にもう一度記録させる（expedition_note が重複する）
  if (expedition.phase === 'ended') {
    return (
      <>
        {briefing}
        {/* 説明を重ねている間は、下の結果画面を操作・読み上げの対象から外す（設計書 §5） */}
        <div inert={isBriefingShown}>
          <ExpeditionSummary
            expedition={expedition}
            onNote={game.noteExpedition}
            exportLogJson={game.exportLogJson}
            onRetry={onRetry}
            onRebuild={onRebuild}
            onShowBriefing={() => setIsBriefingShown(true)}
          />
        </div>
      </>
    );
  }
  if (briefing) return briefing;
  if (expedition.phase === 'offer') {
    return (
      <OfferLayout data-testid="ashen-rampart-offer-layout" data-header-clearance={HEADER_CLEARANCE}>
        {/* 獲得の画面では stageIndex が既に次のステージを指している（ExpeditionBar の docstring） */}
        <ExpeditionBar expedition={expedition} preview={stage ? stagePreviewOf(stage) : undefined} />
        <OfferChoice offer={expedition.offer} onChoose={game.acquire} />
      </OfferLayout>
    );
  }
  if (!stage || !game.stageCombat) return null;
  return (
    <StageView
      key={`${game.expeditionId}-${expedition.stageIndex}`}
      cards={expedition.deckCards}
      seed={expedition.seed}
      map={stage.map}
      initialState={game.stageCombat}
      expeditionId={game.expeditionId}
      stageIndex={expedition.stageIndex}
      isFinalStage={expedition.stageIndex === expedition.stages.length - 1}
      banner={<ExpeditionBar expedition={expedition} />}
      onSettled={game.settleStage}
    />
  );
};
