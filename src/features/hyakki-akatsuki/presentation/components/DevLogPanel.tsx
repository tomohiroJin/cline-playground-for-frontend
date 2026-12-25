/**
 * 判定用のログの集計（開発用。?dev=1 のときだけ出す）。
 */
import React from 'react';
import styled from 'styled-components';
import { summarizePlayLogs } from '../../application/play-log';
import type { PlayLog } from '../../application/play-log';
import type { ChoiceCounts } from '../../domain/choices';
import { COLORS } from '../colors';

const Panel = styled.section`
  width: min(100%, 392px);
  padding: 8px 12px;
  box-sizing: border-box;
  border: 1px dashed ${COLORS.sumi};
  font-size: 0.8125rem;
  text-align: left;

  p {
    margin: 4px 0;
  }
`;

type DevLogPanelProps = {
  readonly logs: ReadonlyArray<PlayLog>;
  /** いまの手番で選べる手の数 */
  readonly current: ChoiceCounts;
};

export const DevLogPanel: React.FC<DevLogPanelProps> = ({ logs, current }) => {
  const summary = summarizePlayLogs(logs);
  return (
    <Panel aria-label="判定用のログ">
      <p>
        {summary.plays}回・{summary.turns}手番。分かれていた手番 {summary.splitTurns}（
        {Math.round(summary.splitRate * 100)}%）
      </p>
      <p>
        いまの手番: 安全な手 {current.safeMoves}、見覚えできる手 {current.memorizeMoves}
      </p>
    </Panel>
  );
};
