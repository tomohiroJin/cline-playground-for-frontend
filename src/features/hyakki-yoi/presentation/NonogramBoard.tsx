/**
 * お絵かきロジックの盤面。列の数字を上、行の数字を左に置き、マスをボタンとして並べる。
 * 十字カーソル（選択中のマス）の行・列を強調し、済んだ数字を消し込む。
 * 幅の広い盤面（15×15）は、幅の狭い画面ではマスと数字を詰めて、行の数字と盤を画面の幅に収める。
 * 拡大したときや、もっと幅の狭い画面では、行の数字を左に残したまま、盤だけを横に送る。
 */
import React, { useEffect, useRef } from 'react';
import styled from 'styled-components';
import type { Board, Mark, PlacedMark } from '../domain/board';
import type { Clues, LineClue } from '../domain/clues';
import type { Contradictions } from '../domain/contradictions';
import { moveCursor } from '../domain/cursor';
import type { Cursor, Direction } from '../domain/cursor';
import type { HintStep } from '../domain/hint';
import { findDoneRuns, getColumn, isLineComplete } from '../domain/line-progress';
import InkStrokes from './InkStrokes';
import type { Ink } from './game-reducer';
import HintFrame from './HintFrame';
import { CLUE_GAP_EM, COMPACT_CLUE_GAP_EM, CROWDED_CLUE_COUNT, CROWDED_CLUE_GAP_EM, getCompactRowClueWidthEm, getRowClueWidthEm } from './text-width';
import {
  BLOCK_SIZE,
  CELL_SIZE_PX,
  COLORS,
  COMPACT_CELL_SIZE_PX,
  COMPACT_MAX_WIDTH_PX,
  NARROW_CELL_SIZE_PX,
  NARROW_MAX_WIDTH_PX,
  WIDE_BOARD_MIN_COLS,
  ZOOMED_CELL_SIZE_PX,
} from './theme';

type NonogramBoardProps = {
  readonly clues: Clues;
  readonly board: Board;
  /** 「矛盾を見る」で見つかった行・列。数字の見出しに印を付ける */
  readonly contradictions: Contradictions;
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
  /** 幅の狭い画面で、幅の広い盤面を拡大しているか */
  readonly zoomed: boolean;
  /** 直前の一手でそろった行・列。墨を走らせる */
  readonly ink?: Ink;
  /** 手がかりで示している線と、2回目に示すマス */
  readonly hint?: Pick<HintStep, 'line'> & Partial<Pick<HintStep, 'cell'>>;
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
  }

  @media (max-width: ${NARROW_MAX_WIDTH_PX}px) {
    &[data-wide='true'] {
      --cell: ${NARROW_CELL_SIZE_PX}px;
    }
  }

  ${COMPACT} {
    &[data-wide='true'][data-zoomed='true'] {
      --cell: ${ZOOMED_CELL_SIZE_PX}px;
    }
  }
`;

// 盤面が画面の幅に収まらないときは、この中を横に送る（マスの上はなぞり入力に使うので、数字のところを引いて送る）。行の数字は左に残す
const Scroller = styled.div`
  max-width: 100%;
  overflow-x: auto;
`;

const Table = styled.table`
  border-collapse: collapse;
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
    color: ${COLORS.shuInk};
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
      min-width: var(--compact-row-clue-width);
    }

    ${Frame}[data-wide='true'] & * + * {
      margin-left: ${COMPACT_CLUE_GAP_EM}em;
    }

    /* 5個以上の行と、「！」が付いた行は詰める（「！」が、左端の数字に重ならないように） */
    ${Frame}[data-wide='true'] &[data-crowded='true'] * + *,
    ${Frame}[data-wide='true'] [data-shown='true'] + & * + * {
      margin-left: ${CROWDED_CLUE_GAP_EM}em;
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
    color: ${COLORS.shuInk};
    font-weight: bold;
  }

  ${COMPACT} {
    /* 盤を横に送っても、行の数字は左に残す。下を通るマスが透けないように、紙の地を敷く */
    ${Frame}[data-wide='true'] & {
      position: sticky;
      left: 0;
      z-index: 2;
      padding: 0 2px 0 0;
      background: ${COLORS.washi};
    }
  }
`;

// 左上の角。盤を横に送ったとき、列の数字が行の数字の上にはみ出さないように隠す
const Corner = styled.td`
  ${COMPACT} {
    ${Frame}[data-wide='true'] & {
      position: sticky;
      left: 0;
      z-index: 2;
      background: ${COLORS.washi};
    }
  }
`;

// 矛盾と手がかりは色だけで示さず、「！」と矢印の記号も添える
// 記号の場所は、何も無いときも空けておく（付いたり消えたりしても、盤面が動かないように）
const ClueMark = styled.strong`
  display: inline-block;
  min-width: 1em;
  font-weight: bold;
  text-align: center;

  /* 朱墨の地に抜いて、数字の色と見まちがえないようにする */
  &[data-shown='true'] {
    background: ${COLORS.shuInk};
    color: ${COLORS.kinari};
  }

  /* 列の数字の上では、1行ぶんの高さを空けておく */
  ${ColumnClue} & {
    display: block;
    height: 1.25em;
  }

  /* 幅の広い盤面を幅の狭い画面で出すときは、横に余りが無いので、数字の枠の左端（先に取った幅の余り）に重ねる */
  ${COMPACT} {
    ${Frame}[data-wide='true'] ${RowClue} & {
      position: absolute;
      top: 50%;
      left: 0;
      min-width: 9px;
      font-size: 9px;
      line-height: 14px;
      transform: translateY(-50%);
    }
  }
`;

const CellSlot = styled.td`
  position: relative;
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
  background: ${COLORS.washi};
  color: ${COLORS.usuzumi};
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  /* なぞり入力のあいだ、画面がスクロールしないようにする */
  touch-action: none;
  user-select: none;

  /* 選択中の行・列 */
  &[data-lit='true'] {
    background: ${COLORS.washiLit};
  }

  &[data-mark='filled'] {
    background: ${COLORS.shikkoku};
    box-shadow: inset 0 0 0 2px ${COLORS.washi};
  }

  /* 選択中のマス。タッチでも分かるよう、フォーカスの輪とは別に枠を付ける */
  &[data-cursor='true'] {
    box-shadow: inset 0 0 0 2px ${COLORS.shuInk}, inset 0 0 0 3px ${COLORS.washiLit};
  }

  &:focus-visible {
    outline: 3px solid ${COLORS.shuInk};
    outline-offset: -3px;
  }

  ${COMPACT} {
    ${Frame}[data-wide='true'] & {
      font-size: 16px;
    }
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

/** 数字の見出しに添える印。矛盾か、手がかり。同時には出ない */
type ClueSign = 'contradicted' | 'hinted' | undefined;

const SIGN_LABELS = { contradicted: '（矛盾）', hinted: '（手がかり）' } as const;

const describeClue = (position: string, clue: LineClue, sign: ClueSign): string =>
  `${position}の数字 ${toClueNumbers(clue).join(' ')}${sign === undefined ? '' : SIGN_LABELS[sign]}`;

/** 印。手がかりの矢印は、線の伸びる向き */
const renderClueSign = (sign: ClueSign, arrow: string) => (
  <ClueMark aria-hidden="true" data-shown={sign !== undefined}>
    {sign === undefined ? '' : sign === 'contradicted' ? '！' : arrow}
  </ClueMark>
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

/** 一筆を始めたマスと、押した位置 */
type StrokeStart = { readonly row: number; readonly col: number; readonly x: number; readonly y: number };

/**
 * 一筆の向きが決まる前の、行き先のマス。指が大きく動いた向き（縦か横）に合わせる。まだ隣へ出ていなければ undefined。
 * マスの端から始めた横の一筆は、少し下へぶれただけで先に下のマスへ入る。それを縦の一筆と取り違えないようにする。
 */
const followDirection = (
  start: StrokeStart,
  cell: { readonly row: number; readonly col: number },
  { clientX, clientY }: React.PointerEvent,
): { readonly row: number; readonly col: number } | undefined => {
  const [dx, dy] = [Math.abs(clientX - start.x), Math.abs(clientY - start.y)];
  const target =
    dx === dy ? cell : dx > dy ? { row: start.row, col: cell.col } : { row: cell.row, col: start.col };
  return target.row === start.row && target.col === start.col ? undefined : target;
};

/**
 * 押した位置が、マスより左（行の数字の上）か。ブラウザは、指の近くにあるボタンへタッチを寄せるので、
 * 行の数字を指で押さえただけで1列目が塗られることがある。
 */
const isLeftOfCell = ({ clientX, currentTarget }: React.PointerEvent): boolean =>
  clientX < currentTarget.getBoundingClientRect().left;

const NonogramBoard: React.FC<NonogramBoardProps> = ({
  clues,
  board,
  contradictions,
  tool,
  cursor,
  onCursorMove,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
  onPaint,
  onCross,
  zoomed,
  ink,
  hint,
}) => {
  // 押している間だけ true。なぞり入力の「動いた」「離した」を、押し始めた一筆にだけ結び付ける
  const strokingRef = useRef(false);
  const startRef = useRef<StrokeStart>({ row: 0, col: 0, x: 0, y: 0 });
  const directedRef = useRef(false);
  const tableRef = useRef<HTMLTableElement>(null);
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

  const startStroke = (event: React.PointerEvent, row: number, col: number) => {
    if (event.button === MOUSE_MIDDLE_BUTTON) return;
    if (wide && isLeftOfCell(event)) return;
    strokingRef.current = true;
    startRef.current = { row, col, x: event.clientX, y: event.clientY };
    directedRef.current = false;
    onStrokeStart(row, col, event.button === MOUSE_RIGHT_BUTTON ? 'crossed' : tool);
  };

  const moveStroke = (event: React.PointerEvent) => {
    const cell = strokingRef.current ? findCellAt(event) : undefined;
    if (cell === undefined) return;
    // 小さいマスでは、向きが決まるまで、指の動いた向きで行き先を選び直す（決まったあとは一筆の側が行・列に固定する）
    const target = wide && !directedRef.current ? followDirection(startRef.current, cell, event) : cell;
    if (target === undefined) return;
    directedRef.current = target.row !== startRef.current.row || target.col !== startRef.current.col;
    onStrokeMove(target.row, target.col);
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

  const findSign = (axis: 'row' | 'col', index: number): ClueSign => {
    if ((axis === 'row' ? contradictions.rows : contradictions.cols).includes(index)) return 'contradicted';
    return hint?.line.axis === axis && hint.line.index === index ? 'hinted' : undefined;
  };

  const renderCell = (row: number, col: number) => {
    const mark = board[row]?.[col] ?? 'blank';
    const isCursor = row === cursor.row && col === cursor.col;
    return (
      <CellSlot key={col}>
        {ink !== undefined && (row === 0 || col === 0) && (
          <InkStrokes ink={ink} row={row} col={col} rows={clues.rows.length} cols={clues.cols.length} />
        )}
        {hint !== undefined && (
          <HintFrame line={hint.line} cell={hint.cell} row={row} col={col} rows={clues.rows.length} cols={clues.cols.length} />
        )}
        <Cell
          type="button"
          aria-label={describeCell(row, col, mark)}
          aria-pressed={mark === 'filled'}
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
            if (event.detail === 0) onPaint(row, col);
          }}
          onContextMenu={(event) => event.preventDefault()}
          onFocus={() => {
            if (!isCursor) onCursorMove(row, col);
          }}
          onKeyDown={(event) => {
            if (event.key.toLowerCase() === 'x') onCross(row, col);
            moveFocus(event, row, col);
          }}
        >
          {mark === 'crossed' ? '×' : ''}
        </Cell>
      </CellSlot>
    );
  };

  return (
    <Frame data-wide={wide} data-zoomed={zoomed}>
      <Scroller>
        <Table
          ref={tableRef}
          style={
            {
              '--row-clue-width': `${getRowClueWidthEm(clues.rows)}em`,
              '--compact-row-clue-width': `${getCompactRowClueWidthEm(clues.rows)}em`,
            } as React.CSSProperties
          }
          onPointerMove={moveStroke}
        >
          <thead>
            <tr>
              <Corner />
              {clues.cols.map((clue, col) => (
                <ColumnClue
                  key={col}
                  scope="col"
                  data-selected={col === cursor.col}
                  aria-label={describeClue(`${col + 1}列目`, clue, findSign('col', col))}
                >
                  {renderClueSign(findSign('col', col), '↓')}
                  {renderClueNumbers(clue, findDoneNumbers(clue, getColumn(board, col)))}
                </ColumnClue>
              ))}
            </tr>
          </thead>
          <tbody>
            {clues.rows.map((clue, row) => {
              const line = board[row] ?? [];
              return (
                <tr key={row}>
                  <RowClue
                    scope="row"
                    data-selected={row === cursor.row}
                    aria-label={describeClue(`${row + 1}行目`, clue, findSign('row', row))}
                  >
                    {renderClueSign(findSign('row', row), '→')}
                    <RowNumbers data-crowded={clue.length >= CROWDED_CLUE_COUNT}>
                      {renderClueNumbers(clue, findDoneNumbers(clue, line))}
                    </RowNumbers>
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
