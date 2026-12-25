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
import { SprintStartScreen } from './SprintStartScreen';
import { GameStats, DerivedStats } from '../../../domain/types';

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

describe('SprintStartScreen', () => {
  const defaultProps = {
    sprint: 0,
    sprintCount: 5,
    stats: mockStats,
    derived: mockDerived,
    visible: true,
    onBegin: jest.fn(),
  };

  it('スプリント番号が表示される', () => {
    render(<SprintStartScreen {...defaultProps} />);
    expect(screen.getByText('SPRINT')).toBeInTheDocument();
    expect(screen.getByText('/5')).toBeInTheDocument();
  });

  it('Beginボタンのクリックでコールバックが呼ばれる', () => {
    const onBegin = jest.fn();
    render(<SprintStartScreen {...defaultProps} onBegin={onBegin} />);

    const button = screen.getByRole('button', { name: /Begin Sprint/ });
    fireEvent.click(button);
    expect(onBegin).toHaveBeenCalledTimes(1);
  });

  it('イベント一覧が表示される', () => {
    render(<SprintStartScreen {...defaultProps} />);
    expect(screen.getByText('SPRINT EVENTS')).toBeInTheDocument();
    expect(screen.getByText('プランニング')).toBeInTheDocument();
  });

  it('2スプリント目以降はステータスが表示される', () => {
    render(<SprintStartScreen {...defaultProps} sprint={1} />);
    expect(screen.getByText('STATUS')).toBeInTheDocument();
    expect(screen.getByText('71%')).toBeInTheDocument();
  });

  it('初回スプリントではステータスが非表示', () => {
    render(<SprintStartScreen {...defaultProps} sprint={0} />);
    expect(screen.queryByText('STATUS')).not.toBeInTheDocument();
  });

  it('負債が高いと警告が表示される', () => {
    render(
      <SprintStartScreen
        {...defaultProps}
        sprint={1}
        stats={{ ...mockStats, debt: 20 }}
      />,
    );
    expect(screen.getByText(/負債蓄積中/)).toBeInTheDocument();
  });
});
