/**
 * 灰燼の城壁 - 戦闘の上の帯（反復7 画面の寸法・設計書 §3.2）
 *
 * 遠征の帯（層・ステージ名・強化の回数）・ライフと危険・シード・一時停止を1つの帯にまとめる。
 * 左 64px は固定表示のホームボタン（FloatingHomeButton）の逃げ。欄ごとに幅を予約し、
 * 危険の出入りやライフの桁で他の欄が動かないようにする。はみ出す文字は省略記号で切る。
 * 横並びは1行（TOP_BAND_PX）、縦1列は2行（TOP_BAND_STACKED_PX）。
 * 危険は赤に加えて必ずテキストでも示す（色だけに依存しない。設計書 §9.1）。
 */
import React from 'react';
import styled from 'styled-components';
import { COLORS } from './theme';
import { HEADER_CLEARANCE, MEDIA_SIDE_BY_SIDE, TOP_BAND_PX, TOP_BAND_STACKED_PX } from './layout-constants';

/** 縦1列の1行の高さ（一時停止ボタンの最小タップ高に合わせる） */
const STACKED_ROW_PX = TOP_BAND_STACKED_PX / 2;

const Band = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  grid-template-rows: ${STACKED_ROW_PX}px ${STACKED_ROW_PX}px;
  align-items: center;
  column-gap: 12px;
  height: ${TOP_BAND_STACKED_PX}px;
  box-sizing: border-box;
  padding: 0 8px 0 ${HEADER_CLEARANCE};
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
  border-bottom: 1px solid ${COLORS.grid};

  /* 縦1列: 1行目に遠征の帯、2行目にライフ・シード・一時停止 */
  & > [data-slot='banner'] {
    grid-column: 1 / -1;
    grid-row: 1;
  }
  & > [data-slot='life'] {
    grid-column: 1;
    grid-row: 2;
  }
  & > [data-slot='seed'] {
    grid-column: 2;
    grid-row: 2;
  }
  & > [data-slot='pause'] {
    grid-column: 3;
    grid-row: 2;
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    grid-template-columns: minmax(0, 1fr) 14em auto auto;
    grid-template-rows: ${TOP_BAND_PX}px;
    height: ${TOP_BAND_PX}px;

    & > [data-slot] {
      grid-row: 1;
    }
    & > [data-slot='banner'] {
      grid-column: 1;
    }
    & > [data-slot='life'] {
      grid-column: 2;
    }
    & > [data-slot='seed'] {
      grid-column: 3;
    }
    & > [data-slot='pause'] {
      grid-column: 4;
    }
  }
`;

const Cell = styled.div`
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Life = styled.span<{ $danger: boolean }>`
  color: ${({ $danger }) => ($danger ? COLORS.dangerText : COLORS.secondary)};
  font-weight: 700;
`;

const PauseButton = styled.button`
  min-height: 44px;
  padding: 0 12px;
  background: transparent;
  color: ${COLORS.secondary};
  border: 1px solid ${COLORS.secondary};
  border-radius: 4px;
  cursor: pointer;
`;

const SeedField = styled.input`
  min-height: 32px;
  width: 90px;
  padding: 0 6px;
  background: transparent;
  color: ${COLORS.secondary};
  border: 1px solid ${COLORS.secondary};
  border-radius: 4px;
`;

interface Props {
  /** 遠征の帯（ExpeditionBar） */
  banner?: React.ReactNode;
  life: number;
  /** ライフが DANGER_LIFE 以下か */
  isDanger: boolean;
  /**
   * 直近に漏れ（敵の砦到達）が起きている最中か。
   * 共通運命の法則: 砦セルが脈動するのに HUD のライフが無音で減ると、
   * 同じ出来事が2つの別の出来事に見えてしまうため、ライフ表示を連動させる。
   */
  isLeaking: boolean;
  isPaused: boolean;
  onTogglePause: () => void;
  /** 現在のランのシード。設計書 §4「常時表示・再現できることが分かる形で」に対応 */
  runSeed: number;
}

export const BattleTopBand: React.FC<Props> = ({
  banner,
  life,
  isDanger,
  isLeaking,
  isPaused,
  onTogglePause,
  runSeed,
}) => {
  const danger = isDanger || isLeaking;
  return (
    <Band data-testid="battle-top-band">
      <Cell data-slot="banner">{banner}</Cell>
      <Cell data-slot="life">
        砦 <Life $danger={danger} data-leaking={isLeaking}>残り {life}</Life>{' '}
        <span data-testid="danger-slot">{danger ? '危険' : ''}</span>
      </Cell>
      <span data-slot="seed">
        <label htmlFor="ashen-rampart-run-seed">シード</label>
        <SeedField
          id="ashen-rampart-run-seed"
          type="text"
          readOnly
          value={String(runSeed)}
          onFocus={(event) => event.currentTarget.select()}
        />
      </span>
      <PauseButton type="button" data-slot="pause" onClick={onTogglePause}>
        {isPaused ? '再開' : '一時停止'}
      </PauseButton>
    </Band>
  );
};
