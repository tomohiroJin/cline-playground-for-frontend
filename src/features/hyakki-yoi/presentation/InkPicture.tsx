/**
 * 写した絵。塗ったマスだけを、すき間なく並べる（罫線も×も出さない）。
 * 絵巻の枠と、写し終えた直後の画面で使う。
 */
import React from 'react';
import styled from 'styled-components';
import type { Grid } from '../domain/grid';
import { COLORS } from './theme';

type InkPictureProps = {
  readonly picture: Grid;
  /** 1マスの一辺（CSS px） */
  readonly inkSize: number;
};

const Picture = styled.span<{ readonly $columns: number; readonly $inkSize: number }>`
  display: grid;
  grid-template-columns: repeat(${({ $columns }) => $columns}, ${({ $inkSize }) => $inkSize}px);
  grid-auto-rows: ${({ $inkSize }) => $inkSize}px;
`;

const Ink = styled.span`
  &[data-ink='true'] {
    background: ${COLORS.shikkoku};
  }
`;

const InkPicture: React.FC<InkPictureProps> = ({ picture, inkSize }) => (
  <Picture $columns={picture[0]?.length ?? 0} $inkSize={inkSize} aria-hidden="true">
    {picture.flatMap((cells, row) => cells.map((filled, col) => <Ink key={`${row}-${col}`} data-ink={filled} />))}
  </Picture>
);

export default InkPicture;
