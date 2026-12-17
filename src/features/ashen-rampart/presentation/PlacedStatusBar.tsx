/**
 * 灰燼の城壁 - 設置物の状態バー
 *
 * バーは常に1本で、意味は台座の形が決める（設計書 §5.1）。守り手=残HP、
 * 罠=残り回数、燠火=再点火の進捗、魔力炉=マナ生成の進捗。プレイヤーが
 * 覚えるルールを1つに保ったまま、これまで見えなかった状態を可視化する。
 *
 * z 順序: 台座(0) < エフェクト(1) < 状態バー(2) < 敵マーカー(3)。
 * 反復2・3 と同じ理由で、エフェクトがバーを覆ってはならない。
 *
 * 幅は台座と一致させる（旧 UnitHpBar の最大HP絶対スケールから変更）。
 * サイズがコスト＝投資額を表す設計に合わせ、バーの長さの意味も揃える。
 */
import React from 'react';
import styled from 'styled-components';
import type { PlateModel } from './board-plates';
import { HP_BAR_COLOR } from './enemy-visual';
import { COLORS } from './theme';

const WIDE_WIDTH_PCT = 90;

const Track = styled.div<{ $left: number; $top: number; $widthCqw: number }>`
  position: absolute;
  left: ${({ $left }) => $left}%;
  top: ${({ $top }) => $top}%;
  width: ${({ $widthCqw }) => $widthCqw}cqw;
  height: 5px;
  transform: translate(-50%, -50%);
  background: ${COLORS.grid};
  /* 草原の上でも読めるよう暗い縁を付ける。outline は高さに数えないので位置は変わらない */
  outline: 1px solid ${COLORS.dominant};
  z-index: 2;
  pointer-events: none;
`;

/** 守り手の体力の段階。残りの割合で決める（>0.5 ok / >0.25 warn / それ以下 danger） */
type HpLevel = 'ok' | 'warn' | 'danger';

const hpLevelOf = (ratio: number): HpLevel => {
  if (ratio > 0.5) return 'ok';
  if (ratio > 0.25) return 'warn';
  return 'danger';
};

/** 色は theme の既存トークンから。緑=回復と同じ、黄=好機色、赤=危険（暗背景で読める明るい赤） */
const HP_LEVEL_COLORS: Record<HpLevel, string> = {
  ok: HP_BAR_COLOR,
  warn: COLORS.opportunity,
  danger: COLORS.dangerText,
};

const Fill = styled.div<{ $ratio: number; $color: string }>`
  height: 100%;
  width: ${({ $ratio }) => Math.max(0, Math.min(1, $ratio)) * 100}%;
  background: ${({ $color }) => $color};
`;

interface Props {
  plate: PlateModel;
  /** 盤面のセル数 */
  columns: number;
  rows: number;
}

export const PlacedStatusBar: React.FC<Props> = ({ plate, columns, rows }) => {
  if (plate.statusMax <= 0) return null;
  const { visual, pos } = plate;
  const cellCqw = 100 / columns;
  const ratio = plate.statusNow / plate.statusMax;
  const level = plate.statusKind === 'hp' ? hpLevelOf(ratio) : undefined;
  const widthCqw = ((visual.isWide ? WIDE_WIDTH_PCT : visual.sizePct) / 100) * cellCqw;
  return (
    <Track
      data-testid={`unit-status-${pos.x}-${pos.y}`}
      role="progressbar"
      aria-valuenow={plate.statusNow}
      aria-valuemin={0}
      aria-valuemax={plate.statusMax}
      aria-label={plate.statusLabel}
      data-level={level}
      $left={((pos.x + 0.5) / columns) * 100}
      // 台座の下端へ寄せ、文字と重ねない
      $top={((pos.y + 0.82) / rows) * 100}
      $widthCqw={widthCqw}
    >
      <Fill $ratio={ratio} $color={level ? HP_LEVEL_COLORS[level] : HP_BAR_COLOR} />
    </Track>
  );
};
