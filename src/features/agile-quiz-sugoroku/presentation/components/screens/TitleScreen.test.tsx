// tone モジュールのモック（ESM パッケージのため Jest で変換できない）
jest.mock('tone', () => ({
  Synth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  NoiseSynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  start: jest.fn(),
  getContext: jest.fn(),
}));

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { TitleScreen } from './TitleScreen';

// styled-components のアニメーション警告を抑制
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  jest.restoreAllMocks();
});

describe('TitleScreen', () => {
  it('タイトルテキストが表示される', () => {
    const onStart = jest.fn();
    render(<TitleScreen onStart={onStart} />);

    expect(screen.getByText('アジャイル・クイズすごろく')).toBeInTheDocument();
    expect(screen.getByText('AGILE QUIZ SUGOROKU')).toBeInTheDocument();
  });

  it('Sprint Startボタンのクリックでコールバックが呼ばれる', () => {
    const onStart = jest.fn();
    render(<TitleScreen onStart={onStart} />);

    const button = screen.getByRole('button', { name: /Sprint Start/ });
    fireEvent.click(button);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('機能紹介が表示される', () => {
    const onStart = jest.fn();
    render(<TitleScreen onStart={onStart} />);

    expect(screen.getByText(/3スプリント/)).toBeInTheDocument();
    expect(screen.getByText(/技術的負債/)).toBeInTheDocument();
    expect(screen.getByText(/コンボボーナス/)).toBeInTheDocument();
  });
});
