/**
 * お絵かきロジックの盤面。列の数字を上、行の数字を左に置き、マスをボタンとして並べる。
 * 十字カーソル（選択中のマス）の行・列を強調し、済んだ数字を消し込む。
 * 幅の広い盤面（15×15）は、幅の狭い画面では行の数字を左に並べず、上の帯に選択中の行の数字だけを出す。
 */
import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import type { Board, Mark, PlacedMark } from '../domain/board';
import type { Clues, LineClue } from '../domain/clues';
import type { Contradictions } from '../domain/contradictions';
import { moveCursor } from '../domain/cursor';
import type { Cursor, Direction } from '../domain/cursor';
import { findDoneRuns, getColumn, isLineComplete } from '../domain/line-progress';
import { CLUE_GAP_EM, fitWideText, getRowClueWidthEm } from './text-width';
import {
  BLOCK_SIZE,
  CELL_SIZE_PX,
  COLORS,
  COMPACT_CELL_SIZE_PX,
  COMPACT_MAX_WIDTH_PX,
  CONTROL_SIZE_PX,
  WIDE_BOARD_MIN_COLS,
  ZOOMED_CELL_SIZE_PX,
} from './theme';

type NonogramBoardProps = {
  readonly clues: Clues;
  readonly board: Board;
  /** 「矛盾を見る」で見つかった行・列。数字の見出しに印を付ける */
  readonly contradictions: Contradictions;
  /** true のとき、盤面を固定して印を変えさせない */
  readonly locked: boolean;
  /** 「塗／×」の切り替えで選んでいる印。主ボタン・タッチの一筆で使う */
  readonly tool: PlacedMark;
  /** 十字カーソル（選択中のマス） */
  readonly cursor: Cursor;
  /** フォーカスや矢印キーで、選択中のマスが変わった */
  readonly onCursorMove: (row: number, col: number) => void;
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

const ARROW_KEYS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

const COMPACT = `@media (max-width: ${COMPACT_MAX_WIDTH_PX}px)`;

// マスの一辺は --cell で決める。幅の広い盤面は、幅の狭い画面で下限の大きさに詰め、拡大ボタンで広げる
const Frame = styled.div`
  --cell: ${CELL_SIZE_PX}px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: 100%;

  ${COMPACT} {
    &[data-wide='true'] {
      --cell: ${COMPACT_CELL_SIZE_PX}px;
    }

    &[data-wide='true'][data-zoomed='true'] {
      --cell: ${ZOOMED_CELL_SIZE_PX}px;
    }
  }
`;

// 選択中の行の数字と拡大ボタン。幅の広い盤面を、幅の狭い画面で出すときだけ見せる
const WideBar = styled.div`
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;

  ${COMPACT} {
    display: flex;
  }
`;

const SelectedRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: 0.5em;
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 4px;
  color: ${COLORS.kinari};
  font-size: 1.5rem;
  font-variant-numeric: tabular-nums;
  line-height: ${CONTROL_SIZE_PX}px;
`;

const SelectedRowName = styled.span`
  font-size: 0.875rem;
`;

const ZoomButton = styled.button`
  min-width: ${fitWideText(2, 12)};
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 12px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
  touch-action: manipulation;

  &[aria-pressed='true'] {
    background: ${COLORS.kinari};
    color: ${COLORS.shikkoku};
  }
`;

// 盤面が画面の幅に収まらないときは、この中を横に送る（マスの上はなぞり入力に使うので、数字のところを引いて送る）
const Scroller = styled.div`
  max-width: 100%;
  overflow-x: auto;
`;

const Table = styled.table`
  border-collapse: collapse;
  color: ${COLORS.kinari};
  font-size: 14px;
  font-variant-numeric: tabular-nums;

  ${COMPACT} {
    ${Frame}[data-wide='true'] & {
      font-size: 12px;
    }
  }
`;

// 済んだ数字。薄くするだけでなく、取り消し線を引く
const DoneNumber = styled.s`
  opacity: 0.5;
  text-decoration: line-through;
`;

const ColumnClue = styled.th`
  padding: 0 0 4px;
  vertical-align: bottom;
  font-weight: normal;
  line-height: 1.25;

  span,
  s {
    display: block;
  }

  &[data-selected='true'] {
    color: ${COLORS.shu};
    font-weight: bold;
  }
`;

// 行の数字。枠の幅は、いちばん長い行の字の数から先に決めておく（書体が届いても、盤面が横に動かないように）
const RowNumbers = styled.span`
  display: inline-block;
  min-width: var(--row-clue-width);

  * + * {
    margin-left: ${CLUE_GAP_EM}em;
  }

  ${COMPACT} {
    ${Frame}[data-wide='true'] & {
      display: none;
    }
  }
`;

// 行が完成したかの点。幅の広い盤面を、幅の狭い画面で出すときだけ見せる。色ではなく ● と ○ で分ける
const RowDot = styled.span`
  display: none;
  width: 10px;
  font-size: 8px;
  line-height: 1;
  text-align: center;

  ${COMPACT} {
    ${Frame}[data-wide='true'] & {
      display: inline-block;
    }
  }
`;

const RowClue = styled.th`
  padding: 0 6px 0 0;
  text-align: right;
  white-space: nowrap;
  font-weight: normal;
  line-height: 1;

  &[data-selected='true'] {
    color: ${COLORS.shu};
    font-weight: bold;
  }

  ${COMPACT} {
    ${Frame}[data-wide='true'] & {
      padding: 0 1px 0 0;
    }
  }
`;

// 矛盾は色だけで示さず、「！」の記号も添える
// 「！」の場所は、矛盾が無いときも空けておく（付いたり消えたりしても、盤面が動かないように）
const ContradictionSign = styled.strong`
  display: inline-block;
  min-width: 1em;
  color: ${COLORS.shu};
  font-weight: bold;
  text-align: center;

  /* 列の数字の上では、1行ぶんの高さを空けておく */
  ${ColumnClue} & {
    display: block;
    height: 1.25em;
  }

  /* 幅の広い盤面を幅の狭い画面で出すときは、横に余りが無いので、完成の点と同じ場所に出す */
  ${COMPACT} {
    ${Frame}[data-wide='true'] ${RowClue} & {
      display: none;
      min-width: 10px;
      font-size: 10px;
    }

    ${Frame}[data-wide='true'] ${RowClue} &[data-shown='true'] {
      display: inline-block;
    }

    ${Frame}[data-wide='true'] ${RowClue} &[data-shown='true'] ~ ${RowDot} {
      display: none;
    }
  }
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
  width: var(--cell);
  height: var(--cell);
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

  /* 選択中の行・列 */
  &[data-lit='true'] {
    background: ${COLORS.kinariShade};
  }

  &[data-mark='filled'] {
    background: ${COLORS.shikkoku};
    box-shadow: inset 0 0 0 2px ${COLORS.kinari};
  }

  /* 選択中のマス。タッチでも分かるよう、フォーカスの輪とは別に枠を付ける */
  &[data-cursor='true'] {
    box-shadow: inset 0 0 0 2px ${COLORS.shu};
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

/** 数字を並べる。済んだ数字（消し込み）には取り消し線を引く */
const renderClueNumbers = (clue: LineClue, done: ReadonlyArray<boolean>) =>
  toClueNumbers(clue).map((run, index) =>
    done[index] === true ? <DoneNumber key={index}>{run}</DoneNumber> : <span key={index}>{run}</span>,
  );

/** 見出しに出す数字ごとの、済みかどうか。0 は、その行・列に何も塗っていなければ済み */
const findDoneNumbers = (clue: LineClue, line: ReadonlyArray<Mark>): ReadonlyArray<boolean> =>
  clue.length > 0 ? findDoneRuns(clue, line) : [isLineComplete(clue, line)];

const describeClue = (position: string, clue: LineClue, contradicted: boolean): string =>
  `${position}の数字 ${toClueNumbers(clue).join(' ')}${contradicted ? '（矛盾）' : ''}`;

const renderContradictionSign = (contradicted: boolean) => (
  <ContradictionSign aria-hidden="true" data-shown={contradicted}>
    {contradicted ? '！' : ''}
  </ContradictionSign>
);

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
  cursor,
  onCursorMove,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
  onPaint,
  onCross,
}) => {
  // 押している間だけ true。なぞり入力の「動いた」「離した」を、押し始めた一筆にだけ結び付ける
  const strokingRef = useRef(false);
  const tableRef = useRef<HTMLTableElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const wide = clues.cols.length >= WIDE_BOARD_MIN_COLS;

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

  /** 矢印キーで隣のマスへフォーカスを移す。選択中のマスは、フォーカスを受けた側で変わる */
  const moveFocus = (event: React.KeyboardEvent, row: number, col: number) => {
    const direction = ARROW_KEYS[event.key];
    if (direction === undefined) return;
    event.preventDefault();
    const next = moveCursor({ row, col }, direction, { rows: clues.rows.length, cols: clues.cols.length });
    if (next.row === row && next.col === col) return;
    tableRef.current
      ?.querySelector<HTMLElement>(`button[data-row="${next.row + 1}"][data-col="${next.col + 1}"]`)
      ?.focus();
  };

  const renderCell = (row: number, col: number) => {
    const mark = board[row]?.[col] ?? 'blank';
    const isCursor = row === cursor.row && col === cursor.col;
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
          data-lit={row === cursor.row || col === cursor.col}
          data-cursor={isCursor}
          tabIndex={isCursor ? 0 : -1}
          $thickRight={isBlockEdge(col, clues.cols.length)}
          $thickBottom={isBlockEdge(row, clues.rows.length)}
          onPointerDown={(event) => startStroke(event, row, col)}
          onClick={(event) => {
            // ポインターでの操作は一筆として処理済み。ここではキーボードでの選択（detail が 0）だけを扱う
            if (event.detail === 0) act(onPaint, row, col);
          }}
          onContextMenu={(event) => event.preventDefault()}
          onFocus={() => {
            if (!isCursor) onCursorMove(row, col);
          }}
          onKeyDown={(event) => {
            if (event.key.toLowerCase() === 'x') act(onCross, row, col);
            moveFocus(event, row, col);
          }}
        >
          {mark === 'crossed' ? '×' : ''}
        </Cell>
      </CellSlot>
    );
  };

  const selectedRowClue = clues.rows[cursor.row] ?? [];

  return (
    <Frame data-wide={wide} data-zoomed={zoomed}>
      {wide && (
        <WideBar>
          <SelectedRow role="group" aria-label="選択中の行の数字">
            <SelectedRowName>{cursor.row + 1}行目</SelectedRowName>
            {renderClueNumbers(selectedRowClue, findDoneNumbers(selectedRowClue, board[cursor.row] ?? []))}
          </SelectedRow>
          <ZoomButton type="button" aria-pressed={zoomed} onClick={() => setZoomed((current) => !current)}>
            拡大
          </ZoomButton>
        </WideBar>
      )}
      <Scroller>
        <Table
          ref={tableRef}
          style={{ '--row-clue-width': `${getRowClueWidthEm(clues.rows)}em` } as React.CSSProperties}
          onPointerMove={moveStroke}
        >
          <thead>
            <tr>
              <td />
              {clues.cols.map((clue, col) => (
                <ColumnClue
                  key={col}
                  scope="col"
                  data-selected={col === cursor.col}
                  aria-label={describeClue(`${col + 1}列目`, clue, contradictions.cols.includes(col))}
                >
                  {renderContradictionSign(contradictions.cols.includes(col))}
                  {renderClueNumbers(clue, findDoneNumbers(clue, getColumn(board, col)))}
                </ColumnClue>
              ))}
            </tr>
          </thead>
          <tbody>
            {clues.rows.map((clue, row) => {
              const line = board[row] ?? [];
              const complete = isLineComplete(clue, line);
              return (
                <tr key={row}>
                  <RowClue
                    scope="row"
                    data-selected={row === cursor.row}
                    aria-label={describeClue(`${row + 1}行目`, clue, contradictions.rows.includes(row))}
                  >
                    {renderContradictionSign(contradictions.rows.includes(row))}
                    <RowNumbers>{renderClueNumbers(clue, findDoneNumbers(clue, line))}</RowNumbers>
                    <RowDot aria-hidden="true" data-complete={complete}>
                      {complete ? '●' : '○'}
                    </RowDot>
                  </RowClue>
                  {clues.cols.map((_, col) => renderCell(row, col))}
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Scroller>
    </Frame>
  );
};

export default NonogramBoard;
