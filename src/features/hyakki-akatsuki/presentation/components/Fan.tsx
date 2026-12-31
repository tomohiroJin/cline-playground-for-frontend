/**
 * 屏風の扇1枚の面。覚えた形なら影の絵、まだなら白い紙。
 * 大きさは親が決める。絵が読み込めないときは、黒い面のまま残る。
 */
import React from 'react';
import styled from 'styled-components';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import { SHAPE_ART } from '../story-art';

const Face = styled.span<{ $seen: boolean }>`
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: ${({ $seen }) => ($seen ? COLORS.kuro : COLORS.kinari)};
`;

const Shape = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

type FanProps = {
  readonly yokai: YokaiId;
  readonly isSeen: boolean;
};

/** 絵の代わりの文は、扇を選んだときの大きな絵に付ける。ここでは飾りとして扱う */
export const Fan: React.FC<FanProps> = ({ yokai, isSeen }) => (
  <Face $seen={isSeen}>
    {isSeen && <Shape src={SHAPE_ART[yokai].src} style={{ objectPosition: `${SHAPE_ART[yokai].focusX}% 50%` }} alt="" width={560} height={560} loading="lazy" decoding="async" />}
  </Face>
);
