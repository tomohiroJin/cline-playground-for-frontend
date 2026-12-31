/**
 * 夜が終わったあとに出す、刻ごとの「あなた」と「最善の手順」の得点と、見覚えの数。
 * 差がいちばん大きい刻に印を付け、次の夜にどこを変えればよいかの手がかりにする。手順そのものは見せない。
 */
import React from 'react';
import styled from 'styled-components';
import { countMemorized, findWidestGap } from '../../domain/hour-scores';
import type { HourScore } from '../../domain/hour-scores';
import { HOUR_RULES, SCORE } from '../../domain/rules';
import { YOKAI_IDS } from '../../domain/yokai';
import { COLORS } from '../colors';
import { MINCHO } from '../yokai-fuda';

const Panel = styled.div`
  width: min(100%, 392px);
  text-align: left;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9375rem;

  th,
  td {
    padding: 4px 6px;
    border-bottom: 1px solid ${COLORS.sumi};
    text-align: right;
    font-weight: 400;
    white-space: nowrap;
  }

  th:first-child {
    font-family: ${MINCHO};
    text-align: left;
    /* 幅の狭い画面では、印だけを次の行へ送る */
    white-space: normal;
  }

  /* 印は、文字と二重線の枠の両方で示す（色だけにしない） */
  tr[data-widest='true'] {
    outline: 3px double ${COLORS.oudo};
    outline-offset: -2px;
  }
`;

const WidestMark = styled.span`
  display: inline-block;
  margin-left: 8px;
  white-space: nowrap;
  color: ${COLORS.oudo};
  font-size: 0.8125rem;
  font-weight: 700;
`;

const Caption = styled.p`
  margin: 8px 0 0;
  font-size: 0.8125rem;
  line-height: 1.6;
`;

type HourScoreTableProps = {
  /** 始めた刻ごとの、自分の成績 */
  readonly mine: ReadonlyArray<HourScore>;
  /** 四刻ぶんの、最善の手順の成績 */
  readonly best: ReadonlyArray<HourScore>;
};

export const HourScoreTable: React.FC<HourScoreTableProps> = ({ mine, best }) => {
  const widest = findWidestGap(mine, best);
  return (
    <Panel data-testid="hour-scores">
      <Table aria-label="刻ごとの得点">
        <thead>
          <tr>
            <th scope="col">刻</th>
            <th scope="col">あなた</th>
            <th scope="col">最善の手順</th>
          </tr>
        </thead>
        <tbody>
          {best.map(({ hour, score }, index) => (
            <tr key={hour} data-hour-score={hour} data-widest={hour === widest ? 'true' : undefined}>
              <th scope="row">
                {HOUR_RULES[hour].name}の刻
                {hour === widest && <WidestMark>差がいちばん大きい</WidestMark>}
              </th>
              <td data-owner="mine">{mine[index]?.score ?? '―'}</td>
              <td data-owner="best">{score}</td>
            </tr>
          ))}
          <tr data-memorized-count="true">
            <th scope="row">見覚え</th>
            <td data-owner="mine">
              {countMemorized(mine)}／{YOKAI_IDS.length}
            </td>
            <td data-owner="best">
              {countMemorized(best)}／{YOKAI_IDS.length}
            </td>
          </tr>
        </tbody>
      </Table>
      <Caption>
        最善の手順は、一つの例。後の刻のために、前の刻の点を譲ることもある。寅の刻の最善には、夜明けの{SCORE.dawn}点を含む。
      </Caption>
    </Panel>
  );
};
