/**
 * 灰燼の城壁 - 戦闘の上の帯（反復7 画面の寸法・設計書 §3.2）
 *
 * 遠征の帯（層・ステージ名・強化の回数）・ライフと危険・一時停止を1つの帯にまとめる。
 * 左 64px は固定表示のホームボタン（FloatingHomeButton）の逃げ。欄ごとに幅を予約し、
 * 危険の出入りやライフの桁で他の欄が動かないようにする。はみ出す文字は省略記号で切る。
 * 横並びは1行（TOP_BAND_PX）、縦1列は2行（TOP_BAND_STACKED_PX）。
 * 危険は赤に加えて必ずテキストでも示す（色だけに依存しない。設計書 §9.1）。
 * 「やめる」は一時停止中だけ、一時停止の欄の中に出す（Issue #219 候補3）。進行中に出すと
 * 誤って押せるうえ、最小幅でライフの欄を常に狭める。
 */
import React from 'react';
import styled from 'styled-components';
import { LIFE_INITIAL } from '../domain/combat/combat-state';
import { COLORS } from './theme';
import { HEADER_CLEARANCE, MEDIA_SIDE_BY_SIDE, TOP_BAND_PX, TOP_BAND_STACKED_PX } from './layout-constants';

/** 縦1列の1行の高さ（一時停止ボタンの最小タップ高に合わせる） */
const STACKED_ROW_PX = TOP_BAND_STACKED_PX / 2;

const Band = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: ${STACKED_ROW_PX}px ${STACKED_ROW_PX}px;
  align-items: center;
  column-gap: 12px;
  height: ${TOP_BAND_STACKED_PX}px;
  box-sizing: border-box;
  padding: 0 8px 0 ${HEADER_CLEARANCE};
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
  border-bottom: 1px solid ${COLORS.grid};

  /* 縦1列: 1行目に遠征の帯、2行目にライフ・一時停止 */
  & > [data-slot='banner'] {
    grid-column: 1 / -1;
    grid-row: 1;
  }
  & > [data-slot='life'] {
    grid-column: 1;
    grid-row: 2;
  }
  & > [data-slot='pause'] {
    grid-column: 2;
    grid-row: 2;
  }
  /* 縦1列で「やめる」が出ている間は体力の横棒を畳む。並べたままだとライフの欄が狭まり
     「危険」の文字が切れる（360px で実測 18px 不足）。数値と「危険」は残るので情報は減らない */
  &[data-quit='true'] [role='progressbar'] {
    display: none;
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    grid-template-columns: minmax(0, 1fr) 14em auto;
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
    & > [data-slot='pause'] {
      grid-column: 3;
    }
    &[data-quit='true'] [role='progressbar'] {
      display: inline-block;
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

/** 体力の横棒。文字の行に収め、帯の高さは増やさない */
const LifeBar = styled.span`
  display: inline-block;
  width: 3.5em;
  height: 6px;
  margin: 0 0.4em;
  vertical-align: middle;
  background: ${COLORS.grid};
  border-radius: 3px;
  overflow: hidden;
`;

const LifeFill = styled.span<{ $danger: boolean; $ratio: number }>`
  display: block;
  height: 100%;
  width: ${({ $ratio }) => $ratio * 100}%;
  background: ${({ $danger }) => ($danger ? COLORS.dangerText : COLORS.secondary)};
`;

/** 一時停止の欄。一時停止中は「再開」と「やめる」が並ぶ */
const Actions = styled.div`
  display: flex;
  gap: 8px;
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
  /** 遠征をやめる操作。渡したときだけ、一時停止中に「やめる」を出す */
  onQuit?: () => void;
  /** 詳しい説明を開く操作。始める前だけ渡し、「一時停止」の代わりに「説明」を出す（Issue #460） */
  onShowBriefing?: () => void;
}

export const BattleTopBand: React.FC<Props> = ({
  banner,
  life,
  isDanger,
  isLeaking,
  isPaused,
  onTogglePause,
  onQuit,
  onShowBriefing,
}) => {
  const danger = isDanger || isLeaking;
  const isQuitShown = (isPaused || onShowBriefing !== undefined) && onQuit !== undefined;
  return (
    <Band data-testid="battle-top-band" data-quit={isQuitShown}>
      <Cell data-slot="banner">{banner}</Cell>
      <Cell data-slot="life">
        砦 <Life $danger={danger} data-leaking={isLeaking}>{`${life} / ${LIFE_INITIAL}`}</Life>
        <LifeBar
          role="progressbar"
          aria-label="砦の体力"
          aria-valuenow={life}
          aria-valuemin={0}
          aria-valuemax={LIFE_INITIAL}
        >
          <LifeFill $danger={danger} $ratio={Math.max(0, Math.min(1, life / LIFE_INITIAL))} />
        </LifeBar>{' '}
        <span data-testid="danger-slot">{danger ? '危険' : ''}</span>
      </Cell>
      <Actions data-slot="pause">
        {/* 「やめる」は左に足す。「再開」は押した「一時停止」と同じ右端に残り、続けて押しても「やめる」に当たらない */}
        {isQuitShown && (
          <PauseButton type="button" onClick={onQuit}>
            やめる
          </PauseButton>
        )}
        {onShowBriefing ? (
          <PauseButton type="button" onClick={onShowBriefing}>
            説明
          </PauseButton>
        ) : (
          <PauseButton type="button" onClick={onTogglePause}>
            {isPaused ? '再開' : '一時停止'}
          </PauseButton>
        )}
      </Actions>
    </Band>
  );
};
