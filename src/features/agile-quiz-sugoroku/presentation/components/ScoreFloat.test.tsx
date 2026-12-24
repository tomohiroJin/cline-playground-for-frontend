// tone モジュールのモック（ESM パッケージのため Jest で変換できない）
jest.mock('tone', () => ({
  Synth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  PolySynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  NoiseSynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  Loop: jest.fn().mockImplementation(() => ({
    start: jest.fn().mockReturnThis(),
    stop: jest.fn(),
    dispose: jest.fn(),
  })),
  Transport: {
    bpm: { value: 120 },
    start: jest.fn(),
    stop: jest.fn(),
    cancel: jest.fn(),
  },
  start: jest.fn(),
  now: jest.fn().mockReturnValue(0),
}));

import React from 'react';
import { render, screen } from '@testing-library/react';
import { ScoreFloat } from './ScoreFloat';

describe('ScoreFloat', () => {
  it('スコアテキストが表示される', () => {
    render(<ScoreFloat text="+10pt" />);
    expect(screen.getByText('+10pt')).toBeInTheDocument();
  });

  it('テキストが空の場合何も表示されない', () => {
    const { container } = render(<ScoreFloat text="" />);
    expect(container.firstChild).toBeNull();
  });
});
