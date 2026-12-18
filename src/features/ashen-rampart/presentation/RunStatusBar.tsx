/**
 * 灰燼の城壁 - 次ウェーブの予告の行とライフが減った理由の行
 *
 * 反復7 画面の寸法（設計書 §3.2）で状態帯を分けた。ライフ・危険・シード・一時停止は
 * 上の帯（BattleTopBand）へ移し、ここには情報の列に置く2つの行だけを残す。
 * どちらも空でも同じ高さを占める（反復7 段階2・設計書 §4.0 a）。
 */
import React from 'react';
import styled from 'styled-components';
import type { CombatState } from '../domain/combat/combat-state';
import { nextWavePreview } from './wave-preview';

/** 上の帯の1行（ライフ・危険・一時停止）。一時停止ボタンの最小タップ高 44px に合わせる */
export const STATUS_TOP_ROW_PX = 44;
/** 次ウェーブ予告。2行ぶんを常に予約し、3行目以降は隠す */
export const STATUS_PREVIEW_ROW_PX = 40;
/** ライフが減った理由の行 */
export const STATUS_REASON_ROW_PX = 32;
const STATUS_LINE_HEIGHT_PX = 20;

/** ライフがこの値以下で危険表示に切り替える（定義は life-thresholds.ts。既存の import 先を保つため再 export する） */
export { DANGER_LIFE } from './life-thresholds';

const PreviewLine = styled.p`
  margin: 0;
  flex-shrink: 0;
  height: ${STATUS_PREVIEW_ROW_PX}px;
  line-height: ${STATUS_LINE_HEIGHT_PX}px;
  overflow: hidden;
`;

/**
 * はみ出す文字は省略記号で切る（title で全文を読める）。縦の中央は line-height で揃える
 * （display: flex にすると文字が無名の flex 項目に入り、省略記号が効かない）
 */
const ReasonLine = styled.p`
  margin: 0;
  flex-shrink: 0;
  height: ${STATUS_REASON_ROW_PX}px;
  line-height: ${STATUS_REASON_ROW_PX}px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

/** 次ウェーブの予告（情報の列の1番目）。レーン名はそのステージのマップの `laneNames` */
export const WavePreviewLine: React.FC<{
  state: Pick<CombatState, 'waves' | 'tick'>;
  laneNames: readonly string[];
}> = ({ state, laneNames }) => (
  <PreviewLine data-testid="info-preview">次: {nextWavePreview(state, laneNames)}</PreviewLine>
);

/**
 * ライフが減った理由（反復5・設計書 §5.4）。無ければ空の欄だけを出す。
 *
 * `state.events` は毎 tick 置き換わり1 tick（100ms）しか残らないため、
 * このコンポーネントが自前で導出すると人が読める前に消える。
 * 複数 tick 保持する責務は `useAshenRampartGame`（`overflowNotice` と同じパターン）
 * に持たせ、ここは受け取って描画するだけの純粋な表示に留める。
 */
export const LifeLossReasonLine: React.FC<{ reason?: string }> = ({ reason }) => (
  <ReasonLine data-testid="life-loss-reason-slot" title={reason}>
    {reason ?? ''}
  </ReasonLine>
);
