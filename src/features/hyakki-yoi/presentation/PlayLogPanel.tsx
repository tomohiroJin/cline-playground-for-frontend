/**
 * 開発用のプレイログ表示（?dev=1 のときだけ出す）。
 * 12/30 の判定の条件「見立てに正解した時点の塗り進み具合の中央値が 40〜85%」を確かめるためのもの。
 */
import React from 'react';
import styled from 'styled-components';
import { computeMedianHitProgress } from '../domain/play-log';
import { findYokai } from '../domain/roster';
import type { MitateLogEntry } from '../infrastructure/play-log-storage';
import { COLORS } from './theme';

type PlayLogPanelProps = {
  readonly entries: ReadonlyArray<MitateLogEntry>;
};

const Panel = styled.section`
  width: 100%;
  max-width: 360px;
  padding: 8px 12px;
  border: 1px dashed ${COLORS.kinari};
  font-size: 0.8125rem;
  text-align: left;

  h2 {
    margin: 0 0 4px;
    font-size: 0.875rem;
  }

  p,
  ol {
    margin: 0;
  }

  ol {
    padding-left: 1.5em;
  }
`;

const toPercent = (ratio: number): string => `${Math.round(ratio * 100)}%`;

const nameOf = (id: string): string => findYokai(id)?.name ?? id;

const PlayLogPanel: React.FC<PlayLogPanelProps> = ({ entries }) => {
  const median = computeMedianHitProgress(entries);
  const hitCount = entries.filter((entry) => entry.correct).length;

  return (
    <Panel aria-label="プレイログ（開発用）">
      <h2>プレイログ（開発用）</h2>
      <p>
        正解時の塗り進み具合の中央値: {median === undefined ? '―' : toPercent(median)}（正解 {hitCount} 回）
      </p>
      <ol>
        {entries.map((entry, index) => (
          <li key={index}>
            {nameOf(entry.puzzleId)} ← {nameOf(entry.guessedId)}: {entry.correct ? '当たり' : '外れ'}{' '}
            {toPercent(entry.progress)}
          </li>
        ))}
      </ol>
    </Panel>
  );
};

export default PlayLogPanel;
