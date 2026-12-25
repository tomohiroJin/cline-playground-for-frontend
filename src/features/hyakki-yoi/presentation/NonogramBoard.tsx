/**
 * お絵かきロジックの盤面。列の数字を上、行の数字を左に置き、マスをボタンとして並べる。
 */
import React from 'react';
import styled from 'styled-components';
import type { Clues, LineClue } from '../domain/clues';
import type { Grid } from '../domain/grid';
import { CELL_SIZE_PX, COLORS } from './theme';

type NonogramBoardProps = {
  readonly clues: Clues;
  readonly board: Grid;
  readonly onToggle: (row: number, col: number) => void;
};

const Table = styled.table`
  border-collapse: collapse;
  color: ${COLORS.kinari};
  font-variant-numeric: tabular-nums;
`;

const ColumnClue = styled.th`
  padding: 0 0 6px;
  vertical-align: bottom;
  font-weight: normal;
  line-height: 1.3;

  span {
    display: block;
  }
`;

const RowClue = styled.th`
  padding: 0 8px 0 0;
  text-align: right;
  white-space: nowrap;
  font-weight: normal;

  span + span {
    margin-left: 0.5em;
  }
`;

const CellSlot = styled.td`
  padding: 0;
`;

// 当たり判定をマス全体にするため、枠線もボタンの内側に含める
const Cell = styled.button`
  display: block;
  box-sizing: border-box;
  width: ${CELL_SIZE_PX}px;
  height: ${CELL_SIZE_PX}px;
  margin: 0;
  padding: 0;
  border: 1px solid ${COLORS.sumi};
  border-radius: 0;
  background: ${COLORS.kinari};
  cursor: pointer;
  touch-action: manipulation;

  &[aria-pressed='true'] {
    background: ${COLORS.shikkoku};
    box-shadow: inset 0 0 0 3px ${COLORS.kinari};
  }

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: -3px;
  }
`;

/** 塗るマスが無い行・列は 0 と示す */
const toClueNumbers = (clue: LineClue): ReadonlyArray<number> => (clue.length > 0 ? clue : [0]);

const renderClueNumbers = (clue: LineClue) =>
  toClueNumbers(clue).map((run, index) => <span key={index}>{run}</span>);

const describeClue = (position: string, clue: LineClue): string =>
  `${position}の数字 ${toClueNumbers(clue).join(' ')}`;

const NonogramBoard: React.FC<NonogramBoardProps> = ({ clues, board, onToggle }) => (
  <Table>
    <thead>
      <tr>
        <td />
        {clues.cols.map((clue, col) => (
          <ColumnClue key={col} scope="col" aria-label={describeClue(`${col + 1}列目`, clue)}>
            {renderClueNumbers(clue)}
          </ColumnClue>
        ))}
      </tr>
    </thead>
    <tbody>
      {clues.rows.map((clue, row) => (
        <tr key={row}>
          <RowClue scope="row" aria-label={describeClue(`${row + 1}行目`, clue)}>
            {renderClueNumbers(clue)}
          </RowClue>
          {clues.cols.map((_, col) => (
            <CellSlot key={col}>
              <Cell
                type="button"
                aria-label={`${row + 1}行${col + 1}列`}
                aria-pressed={board[row]?.[col] === true}
                onClick={() => onToggle(row, col)}
              />
            </CellSlot>
          ))}
        </tr>
      ))}
    </tbody>
  </Table>
);

export default NonogramBoard;
