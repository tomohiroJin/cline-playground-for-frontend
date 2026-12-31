/**
 * そろった行・列に、墨がすっと走る。罫線の上を走ってすぐに消えるので、盤の文字や塗りには重ならない。
 * 直前の一手でそろった分だけを描き、続けてそろったら、前の動きをやめて新しい行・列だけを走らせる。
 * 動きを減らす設定では出さない。飾りなので読み上げない（そろったことは、数字の取り消し線が伝える）。
 */
import React from 'react';
import styled, { keyframes } from 'styled-components';
import type { Ink } from './game-reducer';
import { COLORS } from './theme';

type InkStrokesProps = {
  readonly ink: Ink;
  /** 置き場所のマス。行の墨は左端のマスから、列の墨は上端のマスから走る */
  readonly row: number;
  readonly col: number;
  readonly rows: number;
  readonly cols: number;
};

const RUN_MS = 420;
const THICKNESS_PX = 5;

const runAcross = keyframes`
  0% { opacity: 1; transform: scaleX(0); }
  55% { opacity: 1; transform: scaleX(1); }
  100% { opacity: 0; transform: scaleX(1); }
`;

const runDown = keyframes`
  0% { opacity: 1; transform: scaleY(0); }
  55% { opacity: 1; transform: scaleY(1); }
  100% { opacity: 0; transform: scaleY(1); }
`;

const Stroke = styled.span<{ readonly $length: number }>`
  position: absolute;
  z-index: 1;
  background: ${COLORS.shikkoku};
  pointer-events: none;

  &[data-ink-line='row'] {
    bottom: -${Math.floor(THICKNESS_PX / 2)}px;
    left: 0;
    width: calc(var(--cell) * ${({ $length }) => $length});
    height: ${THICKNESS_PX}px;
    /* 筆の入りは太く、抜けは細く */
    clip-path: polygon(0 20%, 4% 0, 60% 10%, 100% 45%, 100% 55%, 55% 90%, 3% 100%);
    transform-origin: left;
    animation: ${runAcross} ${RUN_MS}ms ease-out both;
  }

  /* 盤の端では内側に収める（はみ出すと、盤の入れ物に縦の送りが出てしまう） */
  &[data-edge='true'][data-ink-line='row'] {
    bottom: 0;
  }

  &[data-edge='true'][data-ink-line='col'] {
    right: 0;
  }

  &[data-ink-line='col'] {
    top: 0;
    right: -${Math.floor(THICKNESS_PX / 2)}px;
    width: ${THICKNESS_PX}px;
    height: calc(var(--cell) * ${({ $length }) => $length});
    clip-path: polygon(20% 0, 0 4%, 10% 60%, 45% 100%, 55% 100%, 90% 55%, 100% 3%);
    transform-origin: top;
    animation: ${runDown} ${RUN_MS}ms ease-out both;
  }

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const InkStrokes: React.FC<InkStrokesProps> = ({ ink, row, col, rows, cols }) => {
  const has = (axis: 'row' | 'col', index: number): boolean => ink.lines.some((line) => line.axis === axis && line.index === index);
  return (
    <>
      {col === 0 && has('row', row) && (
        <Stroke key={`row-${ink.id}`} $length={cols} data-ink-line="row" data-edge={row === rows - 1} aria-hidden="true" />
      )}
      {row === 0 && has('col', col) && (
        <Stroke key={`col-${ink.id}`} $length={rows} data-ink-line="col" data-edge={col === cols - 1} aria-hidden="true" />
      )}
    </>
  );
};

export default InkStrokes;
