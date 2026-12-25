/**
 * お絵かきロジックの盤面。列の数字を上、行の数字を左に置き、マスをボタンとして並べる。
 */
import React from 'react';
import styled from 'styled-components';
import type { Board, Mark } from '../domain/board';
import type { Clues, LineClue } from '../domain/clues';
import type { Contradictions } from '../domain/contradictions';
import { BLOCK_SIZE, CELL_SIZE_PX, COLORS } from './theme';

type NonogramBoardProps = {
  readonly clues: Clues;
  readonly board: Board;
  /** 「矛盾を見る」で見つかった行・列。数字の見出しに印を付ける */
  readonly contradictions: Contradictions;
  /** true のとき、盤面を固定して印を変えさせない */
  readonly locked: boolean;
  /** クリック／タップ。置く印は呼び出し側の「塗／×」の切り替えで決める */
  readonly onPaint: (row: number, col: number) => void;
  /** 右クリックと X キー。切り替えに関係なく×を置く */
  readonly onCross: (row: number, col: number) => void;
};

const Table = styled.table`
  border-collapse: collapse;
  color: ${COLORS.kinari};
  font-size: 14px;
  font-variant-numeric: tabular-nums;
`;

const ColumnClue = styled.th`
  padding: 0 0 4px;
  vertical-align: bottom;
  font-weight: normal;
  line-height: 1.25;

  span {
    display: block;
  }
`;

const RowClue = styled.th`
  padding: 0 6px 0 0;
  text-align: right;
  white-space: nowrap;
  font-weight: normal;

  * + span {
    margin-left: 0.4em;
  }
`;

// 矛盾は色だけで示さず、「！」の記号も添える
const ContradictionSign = styled.strong`
  color: ${COLORS.shu};
  font-weight: bold;
`;

const CellSlot = styled.td`
  padding: 0;
`;

type CellStyleProps = {
  readonly $thickRight: boolean;
  readonly $thickBottom: boolean;
};

const THICK_LINE_PX = 3;

// 当たり判定をマス全体にするため、罫線（太い罫線も）をボタンの内側に含める
const Cell = styled.button<CellStyleProps>`
  display: block;
  box-sizing: border-box;
  width: ${CELL_SIZE_PX}px;
  height: ${CELL_SIZE_PX}px;
  margin: 0;
  padding: 0;
  border: 1px solid ${COLORS.sumi};
  border-right-width: ${({ $thickRight }) => ($thickRight ? THICK_LINE_PX : 1)}px;
  border-bottom-width: ${({ $thickBottom }) => ($thickBottom ? THICK_LINE_PX : 1)}px;
  border-radius: 0;
  background: ${COLORS.kinari};
  color: ${COLORS.sumi};
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;

  &[data-mark='filled'] {
    background: ${COLORS.shikkoku};
    box-shadow: inset 0 0 0 2px ${COLORS.kinari};
  }

  &[aria-disabled='true'] {
    cursor: default;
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

const describeClue = (position: string, clue: LineClue, contradicted: boolean): string =>
  `${position}の数字 ${toClueNumbers(clue).join(' ')}${contradicted ? '（矛盾）' : ''}`;

const renderContradictionSign = (contradicted: boolean) =>
  contradicted ? <ContradictionSign aria-hidden="true">！</ContradictionSign> : undefined;

const describeCell = (row: number, col: number, mark: Mark): string =>
  `${row + 1}行${col + 1}列${mark === 'crossed' ? ' ×印' : ''}`;

/** 盤面の端を除き、5マスごとの区切りかどうか */
const isBlockEdge = (index: number, size: number): boolean => (index + 1) % BLOCK_SIZE === 0 && index + 1 < size;

const NonogramBoard: React.FC<NonogramBoardProps> = ({ clues, board, contradictions, locked, onPaint, onCross }) => {
  const act = (action: (row: number, col: number) => void, row: number, col: number) => {
    if (!locked) action(row, col);
  };

  const renderCell = (row: number, col: number) => {
    const mark = board[row]?.[col] ?? 'blank';
    return (
      <CellSlot key={col}>
        <Cell
          type="button"
          aria-label={describeCell(row, col, mark)}
          aria-pressed={mark === 'filled'}
          aria-disabled={locked}
          data-mark={mark}
          data-row={row + 1}
          data-col={col + 1}
          $thickRight={isBlockEdge(col, clues.cols.length)}
          $thickBottom={isBlockEdge(row, clues.rows.length)}
          onClick={() => act(onPaint, row, col)}
          onContextMenu={(event) => {
            event.preventDefault();
            act(onCross, row, col);
          }}
          onKeyDown={(event) => {
            if (event.key.toLowerCase() === 'x') act(onCross, row, col);
          }}
        >
          {mark === 'crossed' ? '×' : ''}
        </Cell>
      </CellSlot>
    );
  };

  return (
    <Table>
      <thead>
        <tr>
          <td />
          {clues.cols.map((clue, col) => (
            <ColumnClue
              key={col}
              scope="col"
              aria-label={describeClue(`${col + 1}列目`, clue, contradictions.cols.includes(col))}
            >
              {renderContradictionSign(contradictions.cols.includes(col))}
              {renderClueNumbers(clue)}
            </ColumnClue>
          ))}
        </tr>
      </thead>
      <tbody>
        {clues.rows.map((clue, row) => (
          <tr key={row}>
            <RowClue scope="row" aria-label={describeClue(`${row + 1}行目`, clue, contradictions.rows.includes(row))}>
              {renderContradictionSign(contradictions.rows.includes(row))}
              {renderClueNumbers(clue)}
            </RowClue>
            {clues.cols.map((_, col) => renderCell(row, col))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
};

export default NonogramBoard;
