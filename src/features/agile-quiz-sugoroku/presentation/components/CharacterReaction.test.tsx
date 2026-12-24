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
import { CharacterReaction } from './CharacterReaction';

describe('CharacterReaction', () => {
  it('situationが指定されると3体のキャラアバターが表示される', () => {
    render(<CharacterReaction situation="correct" />);
    expect(screen.getByTestId('character-reaction')).toBeInTheDocument();
    expect(screen.getByAltText('neko')).toBeInTheDocument();
    expect(screen.getByAltText('inu')).toBeInTheDocument();
    expect(screen.getByAltText('usagi')).toBeInTheDocument();
  });

  it('situationがundefinedでも常時表示される', () => {
    render(<CharacterReaction situation={undefined} />);
    expect(screen.getByTestId('character-reaction')).toBeInTheDocument();
  });

  it('timer指定で表示される', () => {
    render(<CharacterReaction situation="idle" timer={5} quizTags={['scrum']} />);
    expect(screen.getByTestId('character-reaction')).toBeInTheDocument();
  });

  it('quizTags指定で表示される', () => {
    render(<CharacterReaction situation="idle" timer={10} quizTags={['testing']} />);
    expect(screen.getByTestId('character-reaction')).toBeInTheDocument();
  });
});
