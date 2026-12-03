/**
 * 灰燼の城壁 - 盤面の下の拒否理由と能力表示（反復7 段階2・設計書 §4.0 a）
 *
 * 段階1 までは拒否理由と能力表示が出入りするたびに、その下の凡例と手札が上下した。
 * ここは空でも同じ高さを占める枠にし、能力表示が閉じているときは
 * 能力表示の導線を出す（段階1 の試遊で能力表示は一度も開かれなかった。§3.8）。
 *
 * 守り手の札を選んでいる間は、導線の代わりに赤い斜線の説明の行を出す（画面の寸法の設計書 §3.5.1）。
 * 斜線が「置ける印」に読まれていたので、盤面と同じ模様の見本と1行の説明で意味を示す。
 * 説明を出している間は導線の「置いた札は選択中も可」が見えないが、選択中に置いた札を開ける動作は変えない。
 */
import React from 'react';
import styled from 'styled-components';
import type { PlateModel } from './board-plates';
import { InspectPanel, EnemyInspectPanel } from './InspectPanel';
import { COLORS } from './theme';
import { STRIPE_SWATCH_WIDTH_PX, cellBackgroundOf } from './board-colors';
import {
  BOARD_INFO_GAP_PX,
  BOARD_INFO_LINE_PX,
  BOARD_INFO_SLOT_HEIGHT_PX,
  INSPECT_ROW_HEIGHT_PX,
} from './layout-constants';

/**
 * 拒否理由の色トーン（StageView から移設）
 *
 * 拒否は「不便」であって砦が削られる「本当の危険」ではないため、赤は使わない。
 * この定数から色と data-tone 属性の両方を導出する（片方だけ変えられないように）。
 */
export const REJECTION_NOTICE_TONE = 'opportunity' as const;

/**
 * 能力表示が閉じているときの導線（反復7 段階2・§4.3 #4）
 *
 * 置いた札は札の選択中でも開ける。敵は盤面のセル（選択していないとき）と凡例から開ける。
 * 27字。360px の枠（左右の余白を除いて約29字）に収まる長さにした。
 */
export const INSPECT_HINT_TEXT = '札・敵・凡例をタップで能力表示（置いた札は選択中も可）';

/**
 * 赤い斜線の説明（画面の寸法の設計書 §3.5.1。本人に示した文言のまま。変えない）
 *
 * 長い文は 29字。説明の行の幅が足りないときは短い文（23字）に切り替える（決まったこと3）。
 */
export const STRIPE_LEGEND_TEXT = '赤い斜線：射程を持つ敵の攻撃が届く場所（置けるが削られる）';
export const STRIPE_LEGEND_SHORT_TEXT = '斜線：射程の敵の攻撃が届く（置けるが削られる）';

/**
 * 長い文が収まる説明の行の最小幅（px）。これ未満の幅では短い文に切り替える
 *
 * 見積もり: 11px の文字 29字（319px）＋見本 24px＋隙間 6px＋左右の余白 16px ≒ 365px → 370px。
 * 計画 Task 4b の Step 7 の E2E で実測して直す。
 */
export const STRIPE_LEGEND_LONG_MIN_PX = 370;

const Slot = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${BOARD_INFO_GAP_PX}px;
  height: ${BOARD_INFO_SLOT_HEIGHT_PX}px;
  margin-top: 4px;
  overflow: hidden;
`;

const RejectionLine = styled.p`
  margin: 0;
  height: ${BOARD_INFO_LINE_PX}px;
  line-height: ${BOARD_INFO_LINE_PX}px;
  color: ${COLORS[REJECTION_NOTICE_TONE]};
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Hint = styled.p`
  margin: 0;
  height: ${INSPECT_ROW_HEIGHT_PX}px;
  line-height: ${INSPECT_ROW_HEIGHT_PX}px;
  padding: 0 8px;
  font-size: 11px;
  opacity: 0.7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

/** 説明の行の外枠。コンテナクエリが見る幅（container-type）を持つ */
const StripeLegendBox = styled.div`
  container-type: inline-size;
  height: ${INSPECT_ROW_HEIGHT_PX}px;
`;

/**
 * 説明の行。導線の Hint を流用しない別の要素にする
 *
 * text-overflow を付けない（E2E の省略記号の免除に入ると、文が切れても検査が緑になる）。
 * opacity を付けない（見本も暗くなる）。
 * 長短の切り替えは親（ここ）の入れ子のセレクタで書く。span 自身を styled にして
 * @container の中に display: none を書くと、テスト補助が無条件の宣言として読む。
 * max-width: N-1px は端数の幅で漏れるので範囲の書き方（width < N）を使う。
 */
const StripeLegendLine = styled.p`
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  height: ${INSPECT_ROW_HEIGHT_PX}px;
  padding: 0 8px;
  white-space: nowrap;
  font-size: 11px;
  color: ${COLORS.secondary};
  overflow: hidden;

  & [data-variant='short'] {
    display: none;
  }

  @container (width < ${STRIPE_LEGEND_LONG_MIN_PX}px) {
    & [data-variant='long'] {
      display: none;
    }
    & [data-variant='short'] {
      display: inline;
    }
  }
`;

/** 盤面と同じ斜線の模様の見本（新しい記号ではなく既存の模様。線が3本見える幅） */
const StripeSwatch = styled.span`
  flex: none;
  width: ${STRIPE_SWATCH_WIDTH_PX}px;
  height: ${INSPECT_ROW_HEIGHT_PX}px;
  background: ${cellBackgroundOf({ isPath: false, isThreatened: true })};
`;

const StripeLegend: React.FC = () => (
  <StripeLegendBox data-testid="stripe-legend-box">
    <StripeLegendLine data-testid="stripe-legend">
      <StripeSwatch data-testid="stripe-swatch" aria-hidden="true" />
      <span data-variant="long">{STRIPE_LEGEND_TEXT}</span>
      <span data-variant="short">{STRIPE_LEGEND_SHORT_TEXT}</span>
    </StripeLegendLine>
  </StripeLegendBox>
);

interface Props {
  rejectionNotice?: string;
  inspectedPlate?: PlateModel;
  /**
   * いま札を選んでいるか（開いた時点ではなく現在の状態。反復7 段階2・設計書 §4.3 #4）。
   * 選択を解除すれば次のタップで再点火できるため、選択中は「クリックで再点火」チップを出さない
   * （InspectPanel へそのまま渡す）
   */
  isDuringCardSelection?: boolean;
  /** 能力表示を開いている敵の種類（反復7 段階2）。設置物と同時には開かない（フックが排他にする） */
  inspectedEnemyId?: string;
  /** 赤い斜線の説明の行を出すか（守り手の札を選んでいて、斜線のセルがある間。§3.5.1） */
  showStripeLegend?: boolean;
  /** 開いている設置物が「敵の射程内」か（§3.5.1。InspectPanel へそのまま渡す） */
  inspectedPlateInReach?: boolean;
}

/**
 * 能力表示の行。設置物・敵・斜線の説明・導線のどれか1つだけを、同じ高さ（INSPECT_ROW_HEIGHT_PX）の1行に出す。
 * 両方渡っても設置物を出す（フックの排他が崩れても行を2つにして枠を溢れさせない）。
 * 能力表示は斜線の説明より優先する（§3.5.1）
 */
const inspectRowOf = ({
  inspectedPlate,
  inspectedEnemyId,
  isDuringCardSelection,
  showStripeLegend,
  inspectedPlateInReach,
}: Props): React.ReactNode => {
  if (inspectedPlate) {
    return (
      <InspectPanel
        plate={inspectedPlate}
        isDuringCardSelection={isDuringCardSelection}
        isInEnemyReach={inspectedPlateInReach}
      />
    );
  }
  if (inspectedEnemyId) return <EnemyInspectPanel enemyId={inspectedEnemyId} />;
  if (showStripeLegend) return <StripeLegend />;
  return <Hint data-testid="inspect-hint">{INSPECT_HINT_TEXT}</Hint>;
};

export const BoardInfoSlot: React.FC<Props> = (props) => (
  <Slot data-testid="board-info-slot">
    <RejectionLine data-testid="rejection-line" data-tone={REJECTION_NOTICE_TONE}>
      {props.rejectionNotice ?? ''}
    </RejectionLine>
    {inspectRowOf(props)}
  </Slot>
);
