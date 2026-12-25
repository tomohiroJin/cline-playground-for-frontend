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
import { ResultScreen } from './ResultScreen';
import { GameStats, DerivedStats, SprintSummary } from '../../../../domain/types';

// styled-components のアニメーション警告を抑制
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  jest.restoreAllMocks();
});

/** テスト用ゲーム統計 */
const mockStats: GameStats = {
  totalCorrect: 5,
  totalQuestions: 7,
  speeds: [3, 4, 5, 6, 3, 4, 5],
  debt: 10,
  emergencyCount: 1,
  emergencySuccess: 1,
  combo: 2,
  maxCombo: 3,
};

/** テスト用派生統計 */
const mockDerived: DerivedStats = {
  correctRate: 71,
  averageSpeed: 4.3,
  stability: 65,
  sprintCorrectRates: [70, 72],
};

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

describe('ResultScreen', () => {
  const defaultProps = {
    derived: mockDerived,
    stats: mockStats,
    log: [mockSummary],
    onReplay: jest.fn(),
  };

  it('難易度のボーナスを含めた評価を表示する', () => {
    // 素点 68.1 点は B、Hard の 1.1 倍で 74.9 点、Extreme の 1.2 倍で 81.7 点の A
    const { unmount } = render(<ResultScreen {...defaultProps} difficulty="normal" />);
    expect(screen.getByText('Collaborative')).toBeInTheDocument();
    unmount();
    render(<ResultScreen {...defaultProps} difficulty="extreme" />);
    expect(screen.getByText('High-Performing')).toBeInTheDocument();
  });

  it('グレードが表示される', () => {
    render(<ResultScreen {...defaultProps} />);
    expect(screen.getByText('BUILD SUCCESS')).toBeInTheDocument();
    expect(screen.getByText('Release v1.0.0')).toBeInTheDocument();
  });

  it('チームタイプが表示される', () => {
    render(<ResultScreen {...defaultProps} />);
    expect(screen.getByText('TEAM MATURITY')).toBeInTheDocument();
  });

  it('統計が表示される', () => {
    render(<ResultScreen {...defaultProps} />);
    expect(screen.getByText('SKILL RADAR')).toBeInTheDocument();
    expect(screen.getByText('SPRINT HISTORY')).toBeInTheDocument();
    expect(screen.getByText('SUMMARY')).toBeInTheDocument();
  });

  it('Play Againボタンのクリックでコールバックが呼ばれる', () => {
    const onReplay = jest.fn();
    render(<ResultScreen {...defaultProps} onReplay={onReplay} />);

    const button = screen.getByRole('button', { name: /Play Again/ });
    fireEvent.click(button);
    expect(onReplay).toHaveBeenCalledTimes(1);
  });

  it('Shareボタンが表示される', () => {
    render(<ResultScreen {...defaultProps} />);
    expect(screen.getByText(/Share/)).toBeInTheDocument();
  });
});
