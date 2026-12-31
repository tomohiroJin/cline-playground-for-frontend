/**
 * 写した護符の紋。その日の紋の形そのものを、朱の小さな印にして、新しい順に並べる。
 */
import React, { useMemo } from 'react';
import styled from 'styled-components';
import type { Grid } from '../domain/grid';
import { CREST_LIMIT, listCrests } from '../domain/talisman-crests';
import { COLORS } from './theme';

type CrestListProps = {
  /** 写した日（YYYY-MM-DD）。新しい順 */
  readonly dates: ReadonlyArray<string>;
};

/** 印の一辺（CSS px）。10×10 の紋の1マスが、ちょうど 3px になる */
const CREST_SIZE_PX = 30;

const Section = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  font-size: 0.875rem;

  h2 {
    margin: 0;
    font-size: inherit;
    font-weight: normal;
  }
`;

// 紋が増えても、スマホで1段に8つ、多くて4段に収まる
const Crests = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  max-width: 352px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Crest = styled.li`
  padding: 4px;
  background: ${COLORS.washi};
  line-height: 0;

  path {
    fill: ${COLORS.shuInk};
  }
`;

/** 塗ったマスを、1マス1つの四角にしてつなげる */
const toPath = (grid: Grid): string =>
  grid.flatMap((cells, row) => cells.flatMap((filled, col) => (filled ? [`M${col} ${row}h1v1h-1z`] : []))).join('');

const describeDate = (date: string): string => {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}年${month}月${day}日の紋`;
};

const CrestList: React.FC<CrestListProps> = ({ dates }) => {
  const crests = useMemo(() => listCrests(dates), [dates]);
  return crests.length === 0 ? null : (
    <Section aria-label="写した護符の紋">
      <h2>写した紋{crests.length >= CREST_LIMIT ? `（新しい${CREST_LIMIT}日ぶん）` : ''}</h2>
      <Crests>
        {crests.map(({ date, grid }) => (
          <Crest key={date} title={describeDate(date)}>
            <svg
              role="img"
              aria-label={describeDate(date)}
              width={CREST_SIZE_PX}
              height={CREST_SIZE_PX}
              viewBox="0 0 10 10"
              shapeRendering="crispEdges"
            >
              <path d={toPath(grid)} />
            </svg>
          </Crest>
        ))}
      </Crests>
    </Section>
  );
};

export default CrestList;
