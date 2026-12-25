import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NonogramBoard from './NonogramBoard';
import type { Clues } from '../domain/clues';

const CLUES: Clues = { rows: [[1, 1], [], [3]], cols: [[1, 1], [1], [1, 1]] };
const BOARD = [
  [true, false, false],
  [false, false, false],
  [false, false, false],
];

const renderBoard = (onToggle: (row: number, col: number) => void = () => undefined) =>
  render(<NonogramBoard clues={CLUES} board={BOARD} onToggle={onToggle} />);

describe('NonogramBoard', () => {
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

  it('塗っていないマスは押されていない状態として伝える', () => {
    renderBoard();

    expect(screen.getByRole('button', { name: '1行2列' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('マスを選ぶと、その行と列の位置を知らせる', async () => {
    const onToggle = jest.fn();
    renderBoard(onToggle);

    await userEvent.click(screen.getByRole('button', { name: '3行2列' }));

    expect(onToggle).toHaveBeenCalledWith(2, 1);
  });
});
