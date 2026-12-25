import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import NonogramBoard from './NonogramBoard';
import type { Board, PlacedMark } from '../domain/board';
import type { Clues } from '../domain/clues';
import type { Contradictions } from '../domain/contradictions';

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
};

const renderBoard = ({ locked = false, tool = 'filled', contradictions = { rows: [], cols: [] } }: Options = {}) => {
  const handlers = {
    onStrokeStart: jest.fn(),
    onStrokeMove: jest.fn(),
    onStrokeEnd: jest.fn(),
    onPaint: jest.fn(),
    onCross: jest.fn(),
  };
  render(
    <NonogramBoard clues={CLUES} board={BOARD} contradictions={contradictions} locked={locked} tool={tool} {...handlers} />,
  );
  return handlers;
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
