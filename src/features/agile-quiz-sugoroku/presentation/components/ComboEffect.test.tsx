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
import { ComboEffect } from './ComboEffect';

describe('ComboEffect', () => {
  it('コンボ2以上でコンボ表示される', () => {
    render(<ComboEffect combo={3} />);
    expect(screen.getByText(/3/)).toBeInTheDocument();
    expect(screen.getByText(/COMBO/)).toBeInTheDocument();
  });

  it('コンボ1以下では何も表示されない', () => {
    const { container } = render(<ComboEffect combo={1} />);
    expect(container.firstChild).toBeNull();
  });

  it('コンボ4以上でLIGHTNING表示', () => {
    render(<ComboEffect combo={4} />);
    expect(screen.getByText(/LIGHTNING/)).toBeInTheDocument();
  });

  it('コンボ8以上でLEGENDARY表示', () => {
    render(<ComboEffect combo={8} />);
    expect(screen.getByText(/LEGENDARY/)).toBeInTheDocument();
  });

  it('isBreakがtrueでCombo Break表示', () => {
    render(<ComboEffect combo={0} isBreak />);
    expect(screen.getByText(/Combo Break/)).toBeInTheDocument();
  });
});
