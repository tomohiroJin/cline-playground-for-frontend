import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { AchievementScreen } from './AchievementScreen';

// styled-components 対応のモック
jest.mock('../ParticleEffect', () => ({
  ParticleEffect: () => null,
}));

describe('AchievementScreen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('実績一覧が表示される', () => {
    const onBack = jest.fn();
    render(<AchievementScreen onBack={onBack} />);
    expect(screen.getByText('実績一覧')).toBeInTheDocument();
    expect(screen.getByText('はじめの一歩')).toBeInTheDocument();
    expect(screen.getByText('コンボマスター')).toBeInTheDocument();
  });

  it('達成数が表示される', () => {
    render(<AchievementScreen onBack={jest.fn()} />);
    expect(screen.getByText(/0 \/ 20 達成/)).toBeInTheDocument();
  });

  it('戻るボタンでonBackが呼ばれる', () => {
    const onBack = jest.fn();
    render(<AchievementScreen onBack={onBack} />);
    fireEvent.click(screen.getByText('戻る'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('アンロック済み実績がある場合に達成数が更新される', () => {
    localStorage.setItem('aqs_achievements', JSON.stringify({
      unlocked: { 'first-clear': 1000, 'combo-5': 2000 },
    }));
    render(<AchievementScreen onBack={jest.fn()} />);
    expect(screen.getByText(/2 \/ 20 達成/)).toBeInTheDocument();
  });
});
