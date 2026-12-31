/**
 * 2夜目からの開幕に添える、これまでの屏風と、今夜の当て（1行）。導入の文とボタンのあいだに出す。
 */
import React from 'react';
import styled from 'styled-components';
import type { AkatsukiRecord } from '../../application/record';
import { YOKAI_IDS } from '../../domain/yokai';
import { COLORS } from '../colors';
import { openingAimOf } from '../opening-aim';
import { ByobuStrip } from './ByobuStrip';

const Panel = styled.div`
  width: min(92vw, 480px);
  text-align: left;
`;

const Aim = styled.p`
  margin: 10px 0 0;
  color: ${COLORS.oudo};
  font-size: clamp(10px, 3.35vw, 15px);
  line-height: 1.5;
  white-space: nowrap;
`;

export const OpeningByobu: React.FC<{ readonly record: AkatsukiRecord }> = ({ record }) => (
  <Panel role="group" aria-label={`これまでの屏風 ${record.seen.length}／${YOKAI_IDS.length}`} data-testid="opening-byobu">
    <ByobuStrip seen={record.seen} />
    <Aim data-testid="opening-aim">{openingAimOf(record)}</Aim>
  </Panel>
);
