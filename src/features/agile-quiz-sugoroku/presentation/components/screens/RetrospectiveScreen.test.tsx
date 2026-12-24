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
import { RetrospectiveScreen } from './RetrospectiveScreen';
import { GameStats, SprintSummary } from '../../../domain/types';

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

describe('RetrospectiveScreen', () => {
  const defaultProps = {
    summary: mockSummary,
    log: [mockSummary],
    stats: mockStats,
    sprint: 0,
    visible: true,
    onNext: jest.fn(),
  };

  it('振り返りタイトルが表示される', () => {
    render(<RetrospectiveScreen {...defaultProps} />);
    expect(screen.getByText('RETROSPECTIVE')).toBeInTheDocument();
    expect(screen.getByText('Sprint 1 振り返り')).toBeInTheDocument();
  });

  it('統計が表示される', () => {
    render(<RetrospectiveScreen {...defaultProps} />);
    expect(screen.getByText('71%')).toBeInTheDocument();
  });

  it('カテゴリが表示される', () => {
    render(<RetrospectiveScreen {...defaultProps} />);
    expect(screen.getByText('CATEGORY')).toBeInTheDocument();
  });

  it('強みと課題が表示される', () => {
    render(<RetrospectiveScreen {...defaultProps} />);
    expect(screen.getByText(/強み/)).toBeInTheDocument();
    expect(screen.getByText(/課題/)).toBeInTheDocument();
  });

  it('次へボタンのクリックでコールバックが呼ばれる', () => {
    const onNext = jest.fn();
    render(<RetrospectiveScreen {...defaultProps} onNext={onNext} />);

    const button = screen.getByRole('button', { name: /Sprint 2/ });
    fireEvent.click(button);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('最終スプリントではReleaseボタンが表示される', () => {
    render(<RetrospectiveScreen {...defaultProps} sprint={2} />);
    expect(screen.getByText(/Release v1.0.0/)).toBeInTheDocument();
  });

  it('緊急対応成功時にメッセージが表示される', () => {
    render(
      <RetrospectiveScreen
        {...defaultProps}
        summary={{ ...mockSummary, hadEmergency: true, emergencySuccessCount: 1 }}
      />,
    );
    expect(screen.getByText(/対応成功/)).toBeInTheDocument();
  });

  it('緊急対応失敗時にメッセージが表示される', () => {
    render(
      <RetrospectiveScreen
        {...defaultProps}
        summary={{ ...mockSummary, hadEmergency: true, emergencySuccessCount: 0 }}
      />,
    );
    expect(screen.getByText(/対応失敗/)).toBeInTheDocument();
  });

  it('onSaveが渡されると保存ボタンが表示される', () => {
    const onSave = jest.fn();
    render(<RetrospectiveScreen {...defaultProps} onSave={onSave} />);
    expect(screen.getByRole('button', { name: /保存して中断/ })).toBeInTheDocument();
  });

  it('onSaveが未定義の場合は保存ボタンが非表示', () => {
    render(<RetrospectiveScreen {...defaultProps} />);
    expect(screen.queryByRole('button', { name: /保存して中断/ })).not.toBeInTheDocument();
  });

  it('保存ボタンクリックでonSaveが呼ばれトーストが表示される', () => {
    const onSave = jest.fn();
    render(<RetrospectiveScreen {...defaultProps} onSave={onSave} />);
    fireEvent.click(screen.getByRole('button', { name: /保存して中断/ }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/保存しました/)).toBeInTheDocument();
  });
});
