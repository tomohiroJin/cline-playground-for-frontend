import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NonogramBoard from './NonogramBoard';
import type { Board } from '../domain/board';
import type { Clues } from '../domain/clues';
import type { Contradictions } from '../domain/contradictions';

const CLUES: Clues = { rows: [[1, 1], [], [3]], cols: [[1, 1], [1], [1, 1]] };
const BOARD: Board = [
  ['filled', 'crossed', 'blank'],
  ['blank', 'blank', 'blank'],
  ['blank', 'blank', 'blank'],
];

type Handlers = {
  readonly onPaint?: (row: number, col: number) => void;
  readonly onCross?: (row: number, col: number) => void;
  readonly locked?: boolean;
  readonly contradictions?: Contradictions;
};

const renderBoard = ({
  onPaint = () => undefined,
  onCross = () => undefined,
  locked = false,
  contradictions = { rows: [], cols: [] },
}: Handlers = {}) =>
  render(
    <NonogramBoard
      clues={CLUES}
      board={BOARD}
      contradictions={contradictions}
      locked={locked}
      onPaint={onPaint}
      onCross={onCross}
    />,
  );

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

    expect(screen.getByRole('button', { name: '1行1列' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('何も無いマスは押されていない状態として伝える', () => {
    renderBoard();

    expect(screen.getByRole('button', { name: '1行3列' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('マスに行と列の番号（1始まり）を属性として付ける', () => {
    renderBoard();

    const cell = screen.getByRole('button', { name: '3行2列' });

    expect([cell.getAttribute('data-row'), cell.getAttribute('data-col')]).toEqual(['3', '2']);
  });

  it('×のマスは、名前と記号の両方で×と伝える', () => {
    renderBoard();

    expect(screen.getByRole('button', { name: '1行2列 ×印' })).toHaveTextContent('×');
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

describe('NonogramBoard の操作', () => {
  it('マスをクリックすると、塗る位置として知らせる', async () => {
    const onPaint = jest.fn();
    renderBoard({ onPaint });

    await userEvent.click(screen.getByRole('button', { name: '3行2列' }));

    expect(onPaint).toHaveBeenCalledWith(2, 1);
  });

  it('マスを右クリックすると、×を置く位置として知らせる', () => {
    const onCross = jest.fn();
    renderBoard({ onCross });

    fireEvent.contextMenu(screen.getByRole('button', { name: '3行2列' }));

    expect(onCross).toHaveBeenCalledWith(2, 1);
  });

  it('右クリックでブラウザのメニューを出さない', () => {
    renderBoard();

    const notCancelled = fireEvent.contextMenu(screen.getByRole('button', { name: '3行2列' }));

    expect(notCancelled).toBe(false);
  });

  it.each(['x', 'X'])('マスにフォーカスして %s キーを押すと、×を置く位置として知らせる', async (key) => {
    const onCross = jest.fn();
    renderBoard({ onCross });
    screen.getByRole('button', { name: '2行3列' }).focus();

    await userEvent.keyboard(key);

    expect(onCross).toHaveBeenCalledWith(1, 2);
  });

  it('固定した盤面では、クリックしても知らせない', async () => {
    const onPaint = jest.fn();
    renderBoard({ onPaint, locked: true });

    await userEvent.click(screen.getByRole('button', { name: '3行2列' }));

    expect(onPaint).not.toHaveBeenCalled();
  });

  it('固定した盤面では、右クリックしても知らせない', () => {
    const onCross = jest.fn();
    renderBoard({ onCross, locked: true });

    fireEvent.contextMenu(screen.getByRole('button', { name: '3行2列' }));

    expect(onCross).not.toHaveBeenCalled();
  });
});
