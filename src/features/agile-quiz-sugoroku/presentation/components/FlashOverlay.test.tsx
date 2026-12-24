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
import { render } from '@testing-library/react';
import { FlashOverlay } from './FlashOverlay';

describe('FlashOverlay', () => {
  it('typeが"correct"の場合に表示される', () => {
    const { container } = render(<FlashOverlay type="correct" />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it('typeが"incorrect"の場合に表示される', () => {
    const { container } = render(<FlashOverlay type="incorrect" />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it('typeが"timeup"の場合に表示される', () => {
    const { container } = render(<FlashOverlay type="timeup" />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it('typeがundefinedの場合に何も表示されない', () => {
    const { container } = render(<FlashOverlay type={undefined} />);
    expect(container.firstChild).toBeNull();
  });
});
