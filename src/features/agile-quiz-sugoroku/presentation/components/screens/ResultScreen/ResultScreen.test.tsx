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
import { act, render, screen, fireEvent } from '@testing-library/react';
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
    onRetry: jest.fn(),
    onReviewMistakes: jest.fn(),
    onBackToTitle: jest.fn(),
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
    const onRetry = jest.fn();
    render(<ResultScreen {...defaultProps} onRetry={onRetry} />);

    const button = screen.getByRole('button', { name: /Play Again/ });
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('Shareボタンが表示される', () => {
    render(<ResultScreen {...defaultProps} />);
    expect(screen.getByText(/Share/)).toBeInTheDocument();
  });

  describe('結末と次の目標', () => {
    const failedProps = {
      ...defaultProps,
      stats: { ...mockStats, totalCorrect: 0, debt: 60 },
      derived: { ...mockDerived, correctRate: 0, stability: 0, sprintCorrectRates: [0] },
    };

    it('1問も正解できなかったら、成功ではなくリリース延期と出す', () => {
      render(<ResultScreen {...failedProps} />);
      expect(screen.getByText('Kick-off')).toBeInTheDocument();
      expect(screen.getByText('リリース延期')).toBeInTheDocument();
      expect(screen.queryByText('BUILD SUCCESS')).not.toBeInTheDocument();
      expect(screen.queryByText('Release v1.0.0')).not.toBeInTheDocument();
    });

    it('次の目標を1つ出す', () => {
      render(<ResultScreen {...failedProps} />);
      expect(screen.getByText(/あと\d+点で C 評価/)).toBeInTheDocument();
    });

    it('返済したスプリントの正解は、割り引いて評価する', () => {
      // 素点は 71 → 68 点で B、5問とも返済中なら 50 → 58 点で C
      render(<ResultScreen {...defaultProps} stats={{ ...mockStats, repayingCorrect: 5 }} />);
      expect(screen.getByText('Developing')).toBeInTheDocument();
    });
  });

  describe('次にすることの選択', () => {
    const mistake = {
      questionText: '問題', options: ['a', 'b', 'c', 'd'], selectedAnswer: 1, correctAnswer: 0,
      correct: false, tags: [], eventId: 'planning',
    };

    it('間違えた問題があるときだけ、復習を選べる', () => {
      const onReviewMistakes = jest.fn();
      const props = { ...defaultProps, onReviewMistakes };
      const { rerender } = render(<ResultScreen {...props} incorrectQuestions={[mistake]} />);
      fireEvent.click(screen.getByRole('button', { name: '間違えた1問だけ復習' }));
      expect(onReviewMistakes).toHaveBeenCalledTimes(1);
      rerender(<ResultScreen {...props} incorrectQuestions={[]} />);
      expect(screen.queryByRole('button', { name: /だけ復習/ })).not.toBeInTheDocument();
    });

    it('Enter でもう一度始まるが、別のボタンを選んでいるときは始まらない', () => {
      jest.useFakeTimers();
      const onRetry = jest.fn();
      render(<ResultScreen {...defaultProps} onRetry={onRetry} />);
      fireEvent.keyDown(document.body, { key: 'Enter' });
      expect(onRetry).not.toHaveBeenCalled();
      // 演出は1段ずつ進む
      for (let i = 0; i < 3; i++) act(() => { jest.advanceTimersByTime(2000); });
      fireEvent.keyDown(screen.getByRole('button', { name: 'タイトルに戻る' }), { key: 'Enter' });
      expect(onRetry).not.toHaveBeenCalled();
      fireEvent.keyDown(document.body, { key: 'Enter' });
      expect(onRetry).toHaveBeenCalledTimes(1);
      jest.useRealTimers();
    });
  });
});
