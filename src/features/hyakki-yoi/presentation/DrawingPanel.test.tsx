import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { computeClues } from '../domain/clues';
import { PUZZLES } from '../domain/puzzles';
import { solvePuzzle } from '../domain/solver';
import DrawingPanel from './DrawingPanel';

const getDrawCell = (row: number, col: number): HTMLElement => {
  const cell = document.querySelector<HTMLElement>(`button[data-draw-row="${row}"][data-draw-col="${col}"]`);
  if (cell === null) throw new Error(`描画の ${row}行${col}列 が無い`);
  return cell;
};
const countDrawCells = () => document.querySelectorAll('button[data-draw-row]').length;
const getVerdict = () => screen.getByRole('status', { name: '描いた絵の判定' }).textContent ?? '';
const getGates = () => within(screen.getByRole('list', { name: '品質ゲート' })).getAllByRole('listitem').map((item) => item.textContent);
const load = (label: string) =>
  fireEvent.change(screen.getByRole('combobox', { name: 'もとにする絵' }), {
    target: { value: [...screen.getAllByRole<HTMLOptionElement>('option')].find((option) => option.textContent === label)?.value },
  });
const getSource = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'puzzles.ts に貼る形' }).value;

describe('DrawingPanel（開発用の描画ページ）', () => {
  it('はじめは白紙の 10×10 で、不合格と出る', () => {
    render(<DrawingPanel />);

    expect([countDrawCells(), getVerdict().includes('判定：不合格')]).toEqual([100, true]);
  });

  it('白紙の 15×15 に切り替えられる', () => {
    render(<DrawingPanel />);

    load('白紙 15×15');

    expect(countDrawCells()).toBe(225);
  });

  it('マスを選ぶと塗り、もう一度選ぶと余白に戻す', () => {
    render(<DrawingPanel />);
    fireEvent.click(getDrawCell(1, 1));
    const painted = getDrawCell(1, 1).getAttribute('aria-pressed');
    fireEvent.click(getDrawCell(1, 1));

    expect([painted, getDrawCell(1, 1).getAttribute('aria-pressed')]).toEqual(['true', 'false']);
  });

  it('収録している絵を読み込むと、合格と、その絵の難易度（掃引回数）が出る', () => {
    render(<DrawingPanel />);
    const oni = PUZZLES.find(({ id }) => id === 'oni');
    const sweeps = solvePuzzle(computeClues(oni?.solution ?? [])).sweeps;

    load(oni?.name ?? '');

    expect(getVerdict()).toContain(`判定：合格／難易度（掃引回数）：${sweeps}／`);
  });

  it('描いている最中に、合否を更新する（合格の絵を1マス崩すと、かかったゲートに×が付く）', () => {
    render(<DrawingPanel />);
    load(PUZZLES.find(({ id }) => id === 'oni')?.name ?? '');
    const before = getGates().filter((gate) => gate?.startsWith('×')).length;

    // 絵をすべて反転に近づけるのではなく、塗りを消していって塗りの比率を下げる
    document.querySelectorAll<HTMLElement>('button[data-draw-row][aria-pressed="true"]').forEach((cell) => fireEvent.click(cell));

    expect([before, getVerdict().includes('判定：不合格'), getGates().some((gate) => gate === '× 2. 塗りの比率が 30〜70%')]).toEqual([
      0,
      true,
      true,
    ]);
  });

  it('塗りの比率を出す', () => {
    render(<DrawingPanel />);
    fireEvent.click(getDrawCell(1, 1));

    expect(getVerdict()).toContain('塗りの比率：1%');
  });

  it('描いた絵を、puzzles.ts に貼る形で出す', () => {
    render(<DrawingPanel />);
    fireEvent.click(getDrawCell(1, 2));

    expect(getSource().split('\n').slice(0, 2)).toEqual(["'.#........',", "'..........',"]);
  });

  it('「直し方を探す」で候補が出て、選ぶと反転して推論だけで解ける絵になる', () => {
    render(<DrawingPanel />);
    // 2×2 の市松模様。数字からは決まらない
    fireEvent.click(getDrawCell(1, 1));
    fireEvent.click(getDrawCell(2, 2));
    const stuck = getGates()[0];

    fireEvent.click(screen.getByRole('button', { name: '直し方を探す' }));
    const [first] = within(screen.getByRole('list', { name: '直し方の候補' })).getAllByRole('button');
    fireEvent.click(first ?? document.body);

    expect([stuck, getGates()[0], screen.queryByRole('list', { name: '直し方の候補' })]).toEqual([
      '× 1. 推論だけで解ける（解が一意）',
      '○ 1. 推論だけで解ける（解が一意）',
      null,
    ]);
  });

  it('推論だけで解ける絵には、候補が無いと出す', () => {
    render(<DrawingPanel />);
    load(PUZZLES.find(({ id }) => id === 'oni')?.name ?? '');

    fireEvent.click(screen.getByRole('button', { name: '直し方を探す' }));

    expect(screen.getByRole('list', { name: '直し方の候補' })).toHaveTextContent('候補はありません');
  });
});
