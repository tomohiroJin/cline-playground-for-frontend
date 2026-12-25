jest.mock('tone', () => ({
  Synth: jest.fn(() => ({ toDestination: jest.fn().mockReturnThis(), triggerAttackRelease: jest.fn() })),
  PolySynth: jest.fn(() => ({ toDestination: jest.fn().mockReturnThis(), triggerAttackRelease: jest.fn() })),
  start: jest.fn(),
  now: jest.fn(() => 0),
}));
jest.mock('../infrastructure/audio/audio-actions', () => {
  const silent = new Proxy({}, { get: () => () => undefined });
  return { createDefaultAudioActions: () => silent };
});

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import AgileQuizSugorokuPage from './AgileQuizSugorokuPage';

describe('AgileQuizSugorokuPage', () => {
  beforeEach(() => { localStorage.clear(); jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  it('チャレンジモードは1問目からタイマーが進む', () => {
    render(<AgileQuizSugorokuPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Challenge' }));
    expect(screen.getByRole('timer')).toHaveTextContent('15');

    act(() => { jest.advanceTimersByTime(3000); });

    expect(screen.getByRole('timer')).toHaveTextContent('12');
  });
});
