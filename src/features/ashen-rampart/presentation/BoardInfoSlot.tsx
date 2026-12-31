/**
 * 灰燼の城壁 - 拒否理由と能力表示（反復7 段階2・設計書 §4.0 a。画面の寸法 §3.2 で情報の列の下端へ）
 *
 * 段階1 までは拒否理由と能力表示が出入りするたびに、その下の凡例（いまはこのステージの敵の一覧）と手札が上下した。
 * ここは空でも同じ高さを占める枠にし、能力表示が閉じているときは
 * 能力表示の導線を出す（段階1 の試遊で能力表示は一度も開かれなかった。§3.8）。
 */
import React from 'react';
import styled from 'styled-components';
import type { PlateModel } from './board-plates';
import { InspectPanel, EnemyInspectPanel } from './InspectPanel';
import { CardInfoPanel } from './CardInfoPanel';
import { COLORS } from './theme';
import { BOARD_INFO_GAP_PX, BOARD_INFO_LINE_PX, INSPECT_WRAP_SLOT_PX } from './layout-constants';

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
 * 置いた札は札の選択中でも開ける。敵は盤面のセル（選択していないとき）から開ける。
 * 凡例はこのステージの敵の一覧に置き換えて押せなくなったので、導線から外した（画面の寸法の設計書 §3.3）。
 * 24字。360px の枠（左右の余白を除いて約29字）に収まる長さにした。
 */
export const INSPECT_HINT_TEXT = '札・敵をタップで能力表示（置いた札は選択中も可）';

/** 始める前の案内（Issue #460）。初めての人には、詳しい説明の代わりに要点だけを出す */
export const FIRST_GUIDE_TEXT =
  '敵を砦に通すとライフが減り、0 で敗北。札を選んで盤面に置く。道に置くと足止めできる。手札があふれてもライフが減る。';
export const PREPARE_GUIDE_TEXT = '手札を押すと札の説明が出ます。地図と最初の波を見て、最初の一手を決めましょう。';

const Slot = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${BOARD_INFO_GAP_PX}px;
  height: ${INSPECT_WRAP_SLOT_PX}px;
  flex-shrink: 0;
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

/** 導線の文。情報の列（320px〜）では折り返しを許す（画面の寸法の設計書 §3.2） */
const Hint = styled.p`
  margin: 0;
  padding: 4px 8px;
  font-size: 11px;
  line-height: 1.5;
  opacity: 0.7;
  overflow: hidden;
`;

const PrepareGuide = styled.p`
  margin: 0;
  padding: 4px 8px;
  font-size: 13px;
  line-height: 1.5;
`;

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
  /** 開いている設置物が「敵の射程内」か（§3.5.1。InspectPanel へそのまま渡す） */
  inspectedPlateInReach?: boolean;
  /** 選んでいる札。能力表示を開いていないあいだ、その札の説明と射程を出す（Issue #460） */
  selectedCardId?: string;
  /** 始める前の案内。渡している間は、能力表示の導線の代わりに出す */
  prepareGuide?: string;
}

/**
 * 能力表示の欄。設置物・敵・選んだ札・導線のどれか1つだけを、同じ枠（INSPECT_WRAP_SLOT_PX）に出す。
 * 両方渡っても設置物を出す（フックの排他が崩れても表示を2つにして枠を溢れさせない）
 */
const inspectRowOf = ({
  inspectedPlate,
  inspectedEnemyId,
  isDuringCardSelection,
  inspectedPlateInReach,
  selectedCardId,
  prepareGuide,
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
  if (selectedCardId) return <CardInfoPanel cardId={selectedCardId} />;
  if (prepareGuide) return <PrepareGuide data-testid="prepare-guide">{prepareGuide}</PrepareGuide>;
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
