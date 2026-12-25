/**
 * 図鑑の画面。名簿の順に12体を並べ、これまでに覚えた形の図鑑文と、最高点を見せる。
 * まだ見ていない妖怪は、札も文も伏せる。
 */
import React from 'react';
import styled from 'styled-components';
import type { AkatsukiRecord } from '../../application/record';
import { ZUKAN_CREDO, ZUKAN_NOTES } from '../../domain/story';
import { YOKAI_IDS } from '../../domain/yokai';
import { COLORS } from '../colors';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';

const Panel = styled.section`
  width: min(92vw, 420px);
  padding: 12px;
  box-sizing: border-box;
  border: 1px solid ${COLORS.sumi};
  border-radius: 8px;
  background: ${COLORS.kuro};
  text-align: left;
`;

const Heading = styled.h2`
  margin: 0 0 4px;
  font-family: ${MINCHO};
  font-size: 1.125rem;
`;

const Lead = styled.p`
  margin: 0 0 8px;
  font-size: 0.875rem;
`;

const Entries = styled.ol`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Entry = styled.li`
  display: flex;
  align-items: flex-start;
  gap: 8px;
`;

const Fuda = styled.span<{ $seen: boolean }>`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px ${({ $seen }) => ($seen ? 'solid' : 'dashed')} ${COLORS.kinari};
  border-radius: 6px;
  font-family: ${MINCHO};
  font-size: 1.25rem;
`;

const Note = styled.p`
  margin: 0;
  font-family: ${MINCHO};
  font-size: 0.9375rem;
  line-height: 1.7;
`;

type ZukanPanelProps = {
  readonly record: AkatsukiRecord;
};

export const ZukanPanel: React.FC<ZukanPanelProps> = ({ record }) => (
  <Panel aria-label="図鑑" data-testid="zukan">
    <Heading>図鑑</Heading>
    <Lead>
      {ZUKAN_CREDO} 覚えた形 <span data-testid="seen-count">{record.seen.length}</span>／{YOKAI_IDS.length}。最高点{' '}
      <span data-testid="high-score">{record.highScore}</span> 点。
    </Lead>
    <Entries>
      {YOKAI_IDS.map((yokai) => {
        const isSeen = record.seen.includes(yokai);
        return (
          <Entry key={yokai} data-zukan={yokai} data-seen={isSeen ? 'true' : 'false'}>
            <Fuda $seen={isSeen} aria-hidden={!isSeen}>
              {isSeen ? YOKAI_FUDA[yokai] : '？'}
            </Fuda>
            <Note>{isSeen ? ZUKAN_NOTES[yokai] : 'まだ見ていない。'}</Note>
          </Entry>
        );
      })}
    </Entries>
  </Panel>
);
