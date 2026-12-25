import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PuzzleTabs from './PuzzleTabs';
import type { PuzzleTab } from './PuzzleTabs';

const TABS: ReadonlyArray<PuzzleTab> = [
  { solved: true, unlocked: true },
  { solved: false, unlocked: true },
  { solved: false, unlocked: false },
];

const renderTabs = (onSelect: (index: number) => void = () => undefined) =>
  render(<PuzzleTabs tabs={TABS} currentIndex={1} onSelect={onSelect} />);

describe('PuzzleTabs（問題の切り替え）', () => {
  it('問題の数だけボタンを並べ、解いた問題と開いていない問題を名前で伝える', () => {
    renderTabs();

    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      '第1問（完成）',
      '第2問',
      '第3問（まだ開いていない）',
    ]);
  });

  it('選んでいる問題を現在地として伝える', () => {
    renderTabs();

    expect(screen.getByRole('button', { name: '第2問' })).toHaveAttribute('aria-current', 'true');
  });

  it('開いていない問題は選べない', () => {
    renderTabs();

    expect(screen.getByRole('button', { name: '第3問（まだ開いていない）' })).toBeDisabled();
  });

  it('開いている問題を選ぶと、その番号を知らせる', async () => {
    const onSelect = jest.fn();
    renderTabs(onSelect);

    await userEvent.click(screen.getByRole('button', { name: '第1問（完成）' }));

    expect(onSelect).toHaveBeenCalledWith(0);
  });
});
