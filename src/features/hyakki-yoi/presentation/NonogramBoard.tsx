/**
 * お絵かきロジックの盤面。列の数字を上、行の数字を左に置き、マスをボタンとして並べる。
 */
import React, { useEffect, useRef } from 'react';
import styled from 'styled-components';
import type { Board, Mark, PlacedMark } from '../domain/board';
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
  /** 「塗／×」の切り替えで選んでいる印。主ボタン・タッチの一筆で使う */
  readonly tool: PlacedMark;
  /** マスを押した（一筆の始まり）。右ボタンのときは、切り替えに関係なく×で始める */
  readonly onStrokeStart: (row: number, col: number, tool: PlacedMark) => void;
  /** 押したまま別のマスへ動いた */
  readonly onStrokeMove: (row: number, col: number) => void;
  /** 離した（一筆の終わり） */
  readonly onStrokeEnd: () => void;
  /** キーボード（スペース／Enter）でマスを選んだ。置く印は呼び出し側の切り替えで決める */
  readonly onPaint: (row: number, col: number) => void;
  /** X キー。切り替えに関係なく×を置く */
  readonly onCross: (row: number, col: number) => void;
};

const MOUSE_MIDDLE_BUTTON = 1;
const MOUSE_RIGHT_BUTTON = 2;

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
  /* なぞり入力のあいだ、画面がスクロールしないようにする */
  touch-action: none;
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

/** 画面上の位置にあるマスの行・列（0始まり）。マスの上でなければ undefined */
const findCellAt = (event: React.PointerEvent): { readonly row: number; readonly col: number } | undefined => {
  // タッチでは event.target が押し始めたマスのままになるので、指の下の要素を調べる（jsdom には無いので target で代える）
  const pointed = document.elementFromPoint?.(event.clientX, event.clientY) ?? event.target;
  const cell = pointed instanceof Element ? pointed.closest('button[data-row][data-col]') : undefined;
  const row = Number(cell?.getAttribute('data-row'));
  const col = Number(cell?.getAttribute('data-col'));
  return Number.isInteger(row) && Number.isInteger(col) && row > 0 && col > 0 ? { row: row - 1, col: col - 1 } : undefined;
};

const NonogramBoard: React.FC<NonogramBoardProps> = ({
  clues,
  board,
  contradictions,
  locked,
  tool,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
  onPaint,
  onCross,
}) => {
  // 押している間だけ true。なぞり入力の「動いた」「離した」を、押し始めた一筆にだけ結び付ける
  const strokingRef = useRef(false);

  // 盤面の外で離しても一筆を終えられるよう、離す合図は window で受ける
  useEffect(() => {
    const endStroke = () => {
      if (!strokingRef.current) return;
      strokingRef.current = false;
      onStrokeEnd();
    };
    window.addEventListener('pointerup', endStroke);
    window.addEventListener('pointercancel', endStroke);
    return () => {
      window.removeEventListener('pointerup', endStroke);
      window.removeEventListener('pointercancel', endStroke);
    };
  }, [onStrokeEnd]);

  const act = (action: (row: number, col: number) => void, row: number, col: number) => {
    if (!locked) action(row, col);
  };

  const startStroke = (event: React.PointerEvent, row: number, col: number) => {
    if (locked || event.button === MOUSE_MIDDLE_BUTTON) return;
    strokingRef.current = true;
    onStrokeStart(row, col, event.button === MOUSE_RIGHT_BUTTON ? 'crossed' : tool);
  };

  const moveStroke = (event: React.PointerEvent) => {
    const cell = strokingRef.current ? findCellAt(event) : undefined;
    if (cell !== undefined) onStrokeMove(cell.row, cell.col);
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
          onPointerDown={(event) => startStroke(event, row, col)}
          onClick={(event) => {
            // ポインターでの操作は一筆として処理済み。ここではキーボードでの選択（detail が 0）だけを扱う
            if (event.detail === 0) act(onPaint, row, col);
          }}
          onContextMenu={(event) => event.preventDefault()}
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
    <Table onPointerMove={moveStroke}>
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
