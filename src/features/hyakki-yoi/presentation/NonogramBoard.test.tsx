import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import NonogramBoard from './NonogramBoard';
import type { Board, PlacedMark } from '../domain/board';
import type { Clues } from '../domain/clues';
import type { Contradictions } from '../domain/contradictions';
import type { Cursor } from '../domain/cursor';

const CLUES: Clues = { rows: [[1, 1], [], [3]], cols: [[1, 1], [1], [1, 1]] };
const BOARD: Board = [
  ['filled', 'crossed', 'blank'],
  ['blank', 'blank', 'blank'],
  ['blank', 'blank', 'blank'],
];

type Options = {
  readonly locked?: boolean;
  readonly tool?: PlacedMark;
  readonly contradictions?: Contradictions;
  readonly cursor?: Cursor;
  readonly clues?: Clues;
  readonly board?: Board;
};

const renderBoard = ({
  locked = false,
  tool = 'filled',
  contradictions = { rows: [], cols: [] },
  cursor = { row: 0, col: 0 },
  clues = CLUES,
  board = BOARD,
}: Options = {}) => {
  const handlers = {
    onCursorMove: jest.fn(),
    onStrokeStart: jest.fn(),
    onStrokeMove: jest.fn(),
    onStrokeEnd: jest.fn(),
    onPaint: jest.fn(),
    onCross: jest.fn(),
  };
  const { unmount } = render(
    <NonogramBoard
      clues={clues}
      board={board}
      contradictions={contradictions}
      locked={locked}
      tool={tool}
      cursor={cursor}
      {...handlers}
    />,
  );
  return { ...handlers, unmount };
};

const getCell = (name: string) => screen.getByRole('button', { name });

/** jsdom には PointerEvent が無いので、ボタンの番号を持つ MouseEvent を pointerdown として送る */
const pressWithButton = (element: HTMLElement, button: number) =>
  fireEvent(element, new MouseEvent('pointerdown', { bubbles: true, button }));

describe('NonogramBoard の表示', () => {
  it('盤面のマスを行数×列数だけ並べる', () => {
    renderBoard();

    expect(screen.getAllByRole('button')).toHaveLength(9);
  });

  it('列の数字を列の見出しとして表示する', () => {
    renderBoard();

    expect(screen.getAllByRole('columnheader').map((header) => header.getAttribute('aria-label'))).toEqual([
      '1列目の数字 1 1',
      '2列目の数字 1',
      '3列目の数字 1 1',
    ]);
  });

  it('行の数字を行の見出しとして表示し、塗るマスが無い行は 0 と示す', () => {
    renderBoard();

    expect(screen.getAllByRole('rowheader').map((header) => header.getAttribute('aria-label'))).toEqual([
      '1行目の数字 1 1',
      '2行目の数字 0',
      '3行目の数字 3',
    ]);
  });

  it('塗ったマスは押された状態として伝える', () => {
    renderBoard();

    expect(getCell('1行1列')).toHaveAttribute('aria-pressed', 'true');
  });

  it('何も無いマスは押されていない状態として伝える', () => {
    renderBoard();

    expect(getCell('1行3列')).toHaveAttribute('aria-pressed', 'false');
  });

  it('マスに行と列の番号（1始まり）を属性として付ける', () => {
    renderBoard();

    const cell = getCell('3行2列');

    expect([cell.getAttribute('data-row'), cell.getAttribute('data-col')]).toEqual(['3', '2']);
  });

  it('×のマスは、名前と記号の両方で×と伝える', () => {
    renderBoard();

    expect(getCell('1行2列 ×印')).toHaveTextContent('×');
  });
});

describe('NonogramBoard の矛盾の表示', () => {
  it('矛盾のある行の見出しに、名前と記号の両方で矛盾と伝える', () => {
    renderBoard({ contradictions: { rows: [2], cols: [] } });

    expect(screen.getByRole('rowheader', { name: '3行目の数字 3（矛盾）' })).toHaveTextContent('！');
  });

  it('矛盾のある列の見出しに、名前と記号の両方で矛盾と伝える', () => {
    renderBoard({ contradictions: { rows: [], cols: [0] } });

    expect(screen.getByRole('columnheader', { name: '1列目の数字 1 1（矛盾）' })).toHaveTextContent('！');
  });

  it('矛盾の無い行の見出しには記号を付けない', () => {
    renderBoard({ contradictions: { rows: [2], cols: [] } });

    expect(screen.getByRole('rowheader', { name: '1行目の数字 1 1' })).not.toHaveTextContent('！');
  });
});

describe('NonogramBoard のなぞり入力', () => {
  it('マスを押すと、選んでいる印で一筆を始める', () => {
    const { onStrokeStart } = renderBoard({ tool: 'filled' });

    fireEvent.pointerDown(getCell('3行2列'));

    expect(onStrokeStart).toHaveBeenCalledWith(2, 1, 'filled');
  });

  it('×を選んでいるときにマスを押すと、×で一筆を始める', () => {
    const { onStrokeStart } = renderBoard({ tool: 'crossed' });

    fireEvent.pointerDown(getCell('3行2列'));

    expect(onStrokeStart).toHaveBeenCalledWith(2, 1, 'crossed');
  });

  it('右ボタンで押すと、切り替えに関係なく×で一筆を始める', () => {
    const { onStrokeStart } = renderBoard({ tool: 'filled' });

    pressWithButton(getCell('3行2列'), 2);

    expect(onStrokeStart).toHaveBeenCalledWith(2, 1, 'crossed');
  });

  it('中ボタンでは一筆を始めない', () => {
    const { onStrokeStart } = renderBoard();

    pressWithButton(getCell('3行2列'), 1);

    expect(onStrokeStart).not.toHaveBeenCalled();
  });

  it('押したまま別のマスへ動くと、そのマスの位置を知らせる', () => {
    const { onStrokeMove } = renderBoard();
    fireEvent.pointerDown(getCell('3行1列'));

    fireEvent.pointerMove(getCell('3行3列'));

    expect(onStrokeMove).toHaveBeenCalledWith(2, 2);
  });

  it('押していないときは、マスの上を動いても知らせない', () => {
    const { onStrokeMove } = renderBoard();

    fireEvent.pointerMove(getCell('3行3列'));

    expect(onStrokeMove).not.toHaveBeenCalled();
  });

  it('数字の見出しの上へ動いても知らせない', () => {
    const { onStrokeMove } = renderBoard();
    fireEvent.pointerDown(getCell('3行1列'));

    fireEvent.pointerMove(screen.getByRole('rowheader', { name: '3行目の数字 3' }));

    expect(onStrokeMove).not.toHaveBeenCalled();
  });

  it('離すと、一筆の終わりを知らせる', () => {
    const { onStrokeEnd } = renderBoard();
    fireEvent.pointerDown(getCell('3行1列'));

    fireEvent.pointerUp(getCell('3行3列'));

    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
  });

  it('盤面の外で離しても、一筆の終わりを知らせる', () => {
    const { onStrokeEnd } = renderBoard();
    fireEvent.pointerDown(getCell('3行1列'));

    fireEvent.pointerUp(document.body);

    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
  });

  it('離したあとは、動いても知らせない', () => {
    const { onStrokeMove } = renderBoard();
    fireEvent.pointerDown(getCell('3行1列'));
    fireEvent.pointerUp(document.body);

    fireEvent.pointerMove(getCell('3行3列'));

    expect(onStrokeMove).not.toHaveBeenCalled();
  });

  it('押していないときに離しても、一筆の終わりを知らせない', () => {
    const { onStrokeEnd } = renderBoard();

    fireEvent.pointerUp(document.body);

    expect(onStrokeEnd).not.toHaveBeenCalled();
  });

  it('右クリックでブラウザのメニューを出さない', () => {
    renderBoard();

    const notCancelled = fireEvent.contextMenu(getCell('3行2列'));

    expect(notCancelled).toBe(false);
  });

  it('固定した盤面では、押しても一筆を始めない', () => {
    const { onStrokeStart } = renderBoard({ locked: true });

    fireEvent.pointerDown(getCell('3行2列'));

    expect(onStrokeStart).not.toHaveBeenCalled();
  });
});

describe('NonogramBoard のキーボード操作', () => {
  it('キーボードでマスを選ぶ（ポインターを伴わないクリック）と、置く位置として知らせる', () => {
    const { onPaint } = renderBoard();

    fireEvent.click(getCell('3行2列'), { detail: 0 });

    expect(onPaint).toHaveBeenCalledWith(2, 1);
  });

  it('ポインターでのクリックは一筆として扱うので、置く位置としては知らせない', () => {
    const { onPaint } = renderBoard();

    fireEvent.click(getCell('3行2列'), { detail: 1 });

    expect(onPaint).not.toHaveBeenCalled();
  });

  it.each(['x', 'X'])('マスにフォーカスして %s キーを押すと、×を置く位置として知らせる', (key) => {
    const { onCross } = renderBoard();

    fireEvent.keyDown(getCell('2行3列'), { key });

    expect(onCross).toHaveBeenCalledWith(1, 2);
  });

  it('固定した盤面では、キーボードで選んでも知らせない', () => {
    const { onPaint } = renderBoard({ locked: true });

    fireEvent.click(getCell('3行2列'), { detail: 0 });

    expect(onPaint).not.toHaveBeenCalled();
  });
});

describe('NonogramBoard の十字カーソル', () => {
  it('選択中のマスだけを Tab の行き先にする', () => {
    renderBoard({ cursor: { row: 1, col: 2 } });

    expect(screen.getAllByRole('button').filter((cell) => cell.tabIndex === 0).map((cell) => cell.getAttribute('aria-label'))).toEqual([
      '2行3列',
    ]);
  });

  it.each([
    ['ArrowUp', '1行2列'],
    ['ArrowDown', '3行2列'],
    ['ArrowLeft', '2行1列'],
    ['ArrowRight', '2行3列'],
  ])('%s で隣のマスへフォーカスを移し、そのマスを選ぶ', (key, expected) => {
    const { onCursorMove } = renderBoard({ cursor: { row: 1, col: 1 } });

    fireEvent.keyDown(getCell('2行2列'), { key });

    const focused = document.activeElement;

    expect([`${focused?.getAttribute('data-row')}行${focused?.getAttribute('data-col')}列`, onCursorMove.mock.calls.at(-1)]).toEqual([
      expected,
      [Number(expected[0]) - 1, Number(expected[2]) - 1],
    ]);
  });

  it('盤面の端では、矢印キーを押しても動かない', () => {
    const { onCursorMove } = renderBoard();
    getCell('1行1列').focus();
    onCursorMove.mockClear();

    fireEvent.keyDown(getCell('1行1列'), { key: 'ArrowUp' });

    expect([document.activeElement?.getAttribute('aria-label'), onCursorMove.mock.calls]).toEqual(['1行1列', []]);
  });

  it('固定した盤面でも、矢印キーでマスを見て回れる', () => {
    renderBoard({ locked: true });

    fireEvent.keyDown(getCell('1行1列'), { key: 'ArrowRight' });

    expect(document.activeElement?.getAttribute('aria-label')).toBe('1行2列 ×印');
  });

  it('マスにフォーカスが来たら、そのマスを選ぶ', () => {
    const { onCursorMove } = renderBoard();

    getCell('3行2列').focus();

    expect(onCursorMove.mock.calls).toEqual([[2, 1]]);
  });

  it('選択中の行と列のマスを強調する', () => {
    renderBoard({ cursor: { row: 1, col: 2 } });

    const lit = screen.getAllByRole('button').filter((cell) => cell.getAttribute('data-lit') === 'true');

    expect(lit.map((cell) => `${cell.getAttribute('data-row')}-${cell.getAttribute('data-col')}`)).toEqual([
      '1-3',
      '2-1',
      '2-2',
      '2-3',
      '3-3',
    ]);
  });

  it('選択中の行と列の、数字の見出しを強調する', () => {
    renderBoard({ cursor: { row: 1, col: 2 } });

    const selected = [...screen.getAllByRole('columnheader'), ...screen.getAllByRole('rowheader')].filter(
      (header) => header.getAttribute('data-selected') === 'true',
    );

    expect(selected.map((header) => header.getAttribute('aria-label'))).toEqual(['3列目の数字 1 1', '2行目の数字 0']);
  });
});

describe('NonogramBoard の数字の消し込み', () => {
  /** 済んだ数字（取り消し線）の一覧 */
  const doneNumbers = (header: HTMLElement): ReadonlyArray<string> =>
    [...header.querySelectorAll('s')].map((done) => done.textContent ?? '');

  it('端から塗り終えたと分かる数字に、取り消し線を付ける', () => {
    renderBoard();

    expect(doneNumbers(screen.getByRole('rowheader', { name: '1行目の数字 1 1' }))).toEqual(['1']);
  });

  it('列の数字も消し込む', () => {
    renderBoard();

    expect(doneNumbers(screen.getByRole('columnheader', { name: '1列目の数字 1 1' }))).toEqual(['1']);
  });

  it('まだ塗っていない行の数字には、取り消し線を付けない', () => {
    renderBoard();

    expect(doneNumbers(screen.getByRole('rowheader', { name: '3行目の数字 3' }))).toEqual([]);
  });

  it('0 は、塗っていないあいだ済みにし、塗ると済みから外す', () => {
    const wrong: Board = [BOARD[0] ?? [], ['filled', 'blank', 'blank'], BOARD[2] ?? []];
    const { unmount } = renderBoard();
    const before = doneNumbers(screen.getByRole('rowheader', { name: '2行目の数字 0' }));
    unmount();
    renderBoard({ board: wrong });

    expect([before, doneNumbers(screen.getByRole('rowheader', { name: '2行目の数字 0' }))]).toEqual([['0'], []]);
  });

  it('行の塗りが数字と一致したかを、行の見出しの点で示す', () => {
    renderBoard({ board: [['filled', 'blank', 'filled'], BOARD[1] ?? [], BOARD[2] ?? []] });

    expect(screen.getAllByRole('rowheader').map((header) => header.querySelector('[data-complete]')?.getAttribute('data-complete'))).toEqual([
      'true',
      'true',
      'false',
    ]);
  });
});

describe('NonogramBoard の 15×15（幅の広い盤面）', () => {
  /** テスト用の 15×15。1行目だけ「3 1」、ほかは空 */
  const WIDE_CLUES: Clues = {
    rows: Array.from({ length: 15 }, (_, row) => (row === 0 ? [3, 1] : row === 4 ? [2] : [])),
    cols: Array.from({ length: 15 }, () => [1]),
  };
  const WIDE_BOARD: Board = Array.from({ length: 15 }, (_, row) =>
    Array.from({ length: 15 }, (_, col) => (row === 0 && col < 3 ? 'filled' : 'blank')),
  );
  const renderWide = (cursor: Cursor = { row: 0, col: 0 }) => renderBoard({ clues: WIDE_CLUES, board: WIDE_BOARD, cursor });
  // 帯と拡大ボタンは、幅の狭い画面でだけ見せる（CSS のメディアクエリ）。jsdom では隠れた扱いになるので hidden も探す
  const getBand = () => screen.getByRole('group', { name: '選択中の行の数字', hidden: true });
  const getZoomButton = () => screen.getByRole('button', { name: '拡大', hidden: true });

  it('選択中の行の数字を、盤面の上の帯に出す', () => {
    renderWide({ row: 4, col: 7 });

    expect(getBand().textContent).toBe('5行目2');
  });

  it('帯の数字も消し込む', () => {
    renderWide();

    const band = getBand();

    expect([...band.querySelectorAll('s')].map((done) => done.textContent)).toEqual(['3']);
  });

  it('拡大ボタンで、盤面の拡大を切り替えられる', () => {
    renderWide();
    const zoom = getZoomButton();

    fireEvent.click(zoom);

    expect([zoom.getAttribute('aria-pressed'), document.querySelector('[data-zoomed]')?.getAttribute('data-zoomed')]).toEqual([
      'true',
      'true',
    ]);
  });

  it('はじめは拡大していない', () => {
    renderWide();

    expect(getZoomButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('10×10 までの盤面には、帯も拡大ボタンも出さない', () => {
    renderBoard();

    expect([
      screen.queryByRole('group', { name: '選択中の行の数字', hidden: true }),
      screen.queryByRole('button', { name: '拡大', hidden: true }),
    ]).toEqual([
      null,
      null,
    ]);
  });
});
