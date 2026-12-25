/**
 * 解説文。写し終えた直後に、名前と朱印の下に出す。読まずに次へ進める。
 */
import React from 'react';
import styled from 'styled-components';
import { AKATSUKI_LINE_PREFIX } from '../domain/texts';
import type { Commentary } from '../domain/texts';
import { COLORS } from './theme';

type CommentaryPanelProps = {
  readonly commentary: Commentary;
};

const Panel = styled.section`
  max-width: 22em;
  padding: 12px 16px;
  border-left: 3px solid ${COLORS.shu};
  font-size: 0.9375rem;
  line-height: 1.9;
  text-align: left;

  p {
    margin: 0;
  }
`;

const Labels = styled.p`
  font-size: 0.8125rem;
`;

const AkatsukiLine = styled.p`
  margin-top: 8px !important;
  padding-top: 8px;
  border-top: 1px solid ${COLORS.sumi};
`;

const CommentaryPanel: React.FC<CommentaryPanelProps> = ({ commentary }) => (
  <Panel aria-label="解説">
    <Labels>{commentary.labels.map((label) => `〔${label}〕`).join('')}</Labels>
    <p>{commentary.body}</p>
    <AkatsukiLine>
      {AKATSUKI_LINE_PREFIX}
      {commentary.akatsukiLine}
    </AkatsukiLine>
  </Panel>
);

export default CommentaryPanel;
