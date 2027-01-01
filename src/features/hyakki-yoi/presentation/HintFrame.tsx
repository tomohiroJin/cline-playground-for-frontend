/**
 * 手がかりの印。示している行か列を破線で囲み、2回目には、決まるマスに輪を重ねる。
 * 盤には何も書かない（塗り・×とまぎれないよう、輪だけにする）。動かさず、場所も取らない。
 * 飾りなので読み上げない（同じことを、盤の上の一言と数字の見出しが伝える）。
 */
import React from 'react';
import styled from 'styled-components';
import type { HintStep } from '../domain/hint';
import { COLORS } from './theme';

type HintFrameProps = {
  readonly line: HintStep['line'];
  readonly cell: HintStep['cell'] | undefined;
  /** 置き場所のマス。行の枠は左端のマス、列の枠は上端のマスに置く */
  readonly row: number;
  readonly col: number;
  readonly rows: number;
  readonly cols: number;
};

const Frame = styled.span<{ readonly $rows: number; readonly $cols: number }>`
  position: absolute;
  z-index: 1;
  top: 0;
  left: 0;
  box-sizing: border-box;
  width: calc(var(--cell) * ${({ $cols }) => $cols});
  height: calc(var(--cell) * ${({ $rows }) => $rows});
  border: 3px dashed ${COLORS.shuInk};
  pointer-events: none;
`;

const Ring = styled.span`
  position: absolute;
  z-index: 1;
  inset: 4px;
  border: 3px solid ${COLORS.shuInk};
  border-radius: 50%;
  pointer-events: none;
`;

const HintFrame: React.FC<HintFrameProps> = ({ line, cell, row, col, rows, cols }) => {
  const isHead = line.axis === 'row' ? row === line.index && col === 0 : col === line.index && row === 0;
  return (
    <>
      {isHead && (
        <Frame
          $rows={line.axis === 'row' ? 1 : rows}
          $cols={line.axis === 'row' ? cols : 1}
          data-hint-line={line.axis}
          aria-hidden="true"
        />
      )}
      {cell?.row === row && cell.col === col && <Ring data-hint-cell={`${row + 1}-${col + 1}`} aria-hidden="true" />}
    </>
  );
};

export default HintFrame;
