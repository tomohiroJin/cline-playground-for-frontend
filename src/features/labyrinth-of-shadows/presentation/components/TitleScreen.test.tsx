import React from 'react';
import { render, screen } from '@testing-library/react';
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
});
