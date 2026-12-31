import React from 'react';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { CONTENT } from '../../domain/content';
import { TitleScreen } from './TitleScreen';
import { gameStateFactory } from '../../application/entity-factory';
import type { Difficulty } from '../../domain/types';

describe('TitleScreen', () => {
  test.each<[Difficulty, string, string]>([
    ['EASY', '初級', '18×18'],
    ['NORMAL', '中級', '22×22'],
    ['HARD', '上級', '28×28'],
  ])('%s のボタンに、実際に遊ぶ迷路の大きさを表示する', (difficulty, label, size) => {
    render(<TitleScreen onStart={jest.fn()} highScores={{}} />);

    const button = screen.getByText(label).closest('button');

    const { maze } = gameStateFactory.create(difficulty);
    expect(`${maze[0].length}×${maze.length}`).toBe(size);
    expect(button).toHaveTextContent(size);
  });

  test('「遊び方」を1回押すと、小石・道具・ポーズを含む全操作の一覧が開く', () => {
    render(<TitleScreen onStart={jest.fn()} highScores={{}} />);

    fireEvent.click(screen.getByRole('button', { name: /遊び方/ }));

    const dialog = within(screen.getByRole('dialog', { name: '遊び方' }));
    for (const { action } of CONTENT.controls) {
      expect(dialog.getByRole('cell', { name: action })).toBeInTheDocument();
    }
    expect(CONTENT.controls.map(c => c.action)).toEqual(
      expect.arrayContaining(['小石を投げる', '手に持った道具を使う', 'ポーズ / 再開'])
    );

    fireEvent.click(dialog.getByRole('button', { name: '閉じる' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('遊び方を読んでいる間は、自動の説明が重ならない', () => {
    jest.useFakeTimers();
    try {
      render(<TitleScreen onStart={jest.fn()} highScores={{}} />);
      fireEvent.click(screen.getByRole('button', { name: /遊び方/ }));
      act(() => jest.advanceTimersByTime(20_000));
      expect(screen.queryByText('クリックで閉じる')).not.toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      act(() => jest.advanceTimersByTime(12_000));
      expect(screen.getByText('クリックで閉じる')).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  test('手記を1枚も見つけていなければ、手記のボタンを出さない', () => {
    render(<TitleScreen onStart={jest.fn()} highScores={{}} />);
    expect(screen.queryByRole('button', { name: /手記/ })).not.toBeInTheDocument();
  });

  test('見つけた手記だけを読み返せる', () => {
    render(<TitleScreen onStart={jest.fn()} highScores={{}} progress={{ chapterCleared: false, notes: [1] }} />);
    fireEvent.click(screen.getByRole('button', { name: '手記 1 / 6' }));

    const dialog = within(screen.getByRole('dialog', { name: '手記' }));
    expect(dialog.getByText('鍵は鳴る。')).toBeInTheDocument();
    expect(dialog.getAllByText('まだ見つけていない')).toHaveLength(5);
  });
});
