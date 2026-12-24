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
import { render, screen } from '@testing-library/react';
import { BarChart } from './BarChart';
import { SprintSummary } from '../../domain/types';

// styled-components のアニメーション警告を抑制
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  jest.restoreAllMocks();
});

/** テスト用スプリントサマリー */
const mockSummary: SprintSummary = {
  sprintNumber: 1,
  correctRate: 71,
  correctCount: 5,
  totalCount: 7,
  averageSpeed: 4.3,
  debt: 10,
  hadEmergency: false,
  emergencySuccessCount: 0,
  categoryStats: {
    planning: { correct: 1, total: 1 },
    impl1: { correct: 1, total: 1 },
    test1: { correct: 0, total: 1 },
  },
};

describe('BarChart', () => {
  it('スプリントラベルが表示される', () => {
    const logs: SprintSummary[] = [mockSummary];
    render(<BarChart logs={logs} />);

    expect(screen.getByText('SP1')).toBeInTheDocument();
  });

  it('正答率が表示される', () => {
    const logs: SprintSummary[] = [mockSummary];
    render(<BarChart logs={logs} />);

    expect(screen.getByText('71%')).toBeInTheDocument();
  });

  it('速度が表示される', () => {
    const logs: SprintSummary[] = [mockSummary];
    render(<BarChart logs={logs} />);

    expect(screen.getByText('4.3s')).toBeInTheDocument();
  });

  it('複数スプリントを表示できる', () => {
    const logs: SprintSummary[] = [
      mockSummary,
      { ...mockSummary, sprintNumber: 2, correctRate: 80 },
    ];
    render(<BarChart logs={logs} />);

    expect(screen.getByText('SP1')).toBeInTheDocument();
    expect(screen.getByText('SP2')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
  });
});
