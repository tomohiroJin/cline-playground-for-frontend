/**
 * 十二扇を1列に並べた、小さな屏風（夜の終わりと、開幕に出す）。飾りなので、数は親が文で添える。
 */
import React from 'react';
import styled from 'styled-components';
import { YOKAI_IDS } from '../../domain/yokai';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import { Fan } from './Fan';

// 右端が一番目。右隻と左隻のあいだを少しあける
const Strip = styled.span`
  display: flex;
  flex-direction: row-reverse;
  gap: 2px;
  padding-top: 4px;
`;

// 今夜増えた扇は、少し持ち上げて下に朱の線を引く（色だけにしない）
const MiniFan = styled.span<{ $isNew: boolean; $opensLeft: boolean }>`
  flex: 1;
  height: 44px;
  margin-left: ${({ $opensLeft }) => ($opensLeft ? '8px' : 0)};
  outline: 1px solid ${COLORS.sumi};
  ${({ $isNew }) => $isNew && `transform: translateY(-4px); box-shadow: 0 4px 0 ${COLORS.shu};`}
`;

type ByobuStripProps = {
  readonly seen: ReadonlyArray<YokaiId>;
  /** 今夜増えた扇 */
  readonly added?: ReadonlyArray<YokaiId>;
};

export const ByobuStrip: React.FC<ByobuStripProps> = ({ seen, added = [] }) => (
  <Strip aria-hidden="true">
    {YOKAI_IDS.map((yokai, index) => (
      <MiniFan key={yokai} $isNew={added.includes(yokai)} $opensLeft={index === YOKAI_IDS.length / 2 - 1} data-added={added.includes(yokai) ? 'true' : undefined}>
        <Fan yokai={yokai} isSeen={seen.includes(yokai)} />
      </MiniFan>
    ))}
  </Strip>
);
