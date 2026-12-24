import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { HistoryScreen } from './HistoryScreen';

// styled-components 対応のモック
jest.mock('../ParticleEffect', () => ({
  ParticleEffect: () => null,
}));

describe('HistoryScreen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('履歴がない場合にメッセージが表示される', () => {
    render(<HistoryScreen onBack={jest.fn()} />);
    expect(screen.getByText('まだプレイ履歴がありません')).toBeInTheDocument();
  });

  it('履歴がある場合にグラフが表示される', () => {
    localStorage.setItem('aqs_history', JSON.stringify([
      {
        totalCorrect: 15, totalQuestions: 21, correctRate: 71,
        averageSpeed: 6.5, stability: 75, debt: 10, maxCombo: 4,
        grade: 'A', gradeLabel: 'High-Performing',
        teamTypeId: 'synergy', teamTypeName: 'シナジーチーム',
        timestamp: Date.now(),
      },
    ]));
    render(<HistoryScreen onBack={jest.fn()} />);
    expect(screen.getByText('正答率の推移')).toBeInTheDocument();
    expect(screen.getByText('直近の結果')).toBeInTheDocument();
  });

  it('戻るボタンでonBackが呼ばれる', () => {
    const onBack = jest.fn();
    render(<HistoryScreen onBack={onBack} />);
    fireEvent.click(screen.getByText('戻る'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
