import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HyakkiYoiPage from './HyakkiYoiPage';

/** 固定問題（傘）の答え。[行, 列] を1始まりで並べる */
const SOLUTION_CELLS = [
  [1, 3],
  [2, 2], [2, 3], [2, 4],
  [3, 1], [3, 2], [3, 3], [3, 4], [3, 5],
  [4, 3],
  [5, 2], [5, 3],
] as const;

const clickCell = (row: number, col: number) =>
  userEvent.click(screen.getByRole('button', { name: `${row}行${col}列` }));

const fillSolution = async () => {
  for (const [row, col] of SOLUTION_CELLS) {
    await clickCell(row, col);
  }
};

describe('HyakkiYoiPage', () => {
  it('題名を見出しとして表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・宵 ― 絵巻を写す');
  });

  it('5×5 の盤面を表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getAllByRole('button', { name: /^\d行\d列$/ })).toHaveLength(25);
  });

  it('はじめは完成の表示を出さない', () => {
    render(<HyakkiYoiPage />);

    expect(screen.queryByText('完成')).not.toBeInTheDocument();
  });

  it('マスをクリックすると塗る', async () => {
    render(<HyakkiYoiPage />);

    await clickCell(1, 3);

    expect(screen.getByRole('button', { name: '1行3列' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('塗ったマスをもう一度クリックすると元に戻す', async () => {
    render(<HyakkiYoiPage />);

    await clickCell(1, 3);
    await clickCell(1, 3);

    expect(screen.getByRole('button', { name: '1行3列' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('数字のとおりに塗り終えると完成を表示する', async () => {
    render(<HyakkiYoiPage />);

    await fillSolution();

    expect(screen.getByRole('status')).toHaveTextContent('完成');
  });

  it('余分なマスを塗っている間は完成を表示しない', async () => {
    render(<HyakkiYoiPage />);

    await fillSolution();
    await clickCell(1, 1);

    expect(screen.queryByText('完成')).not.toBeInTheDocument();
  });
});
