import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ChallengeResultScreen } from './ChallengeResultScreen';

// styled-components 対応のモック
jest.mock('../ParticleEffect', () => ({
  ParticleEffect: () => null,
}));

describe('ChallengeResultScreen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('正解数が表示される', () => {
    render(
      <ChallengeResultScreen
        correctCount={12}
        maxCombo={5}
        onRetry={jest.fn()}
        onBack={jest.fn()}
      />
    );
    expect(screen.getByText('チャレンジ終了')).toBeInTheDocument();
    // 正解数が含まれる要素が存在する
    const elements = screen.getAllByText('12');
    expect(elements.length).toBeGreaterThan(0);
  });

  it('最大コンボが表示される', () => {
    render(
      <ChallengeResultScreen
        correctCount={12}
        maxCombo={5}
        onRetry={jest.fn()}
        onBack={jest.fn()}
      />
    );
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('リトライボタンでonRetryが呼ばれる', () => {
    const onRetry = jest.fn();
    render(
      <ChallengeResultScreen
        correctCount={12}
        maxCombo={5}
        onRetry={onRetry}
        onBack={jest.fn()}
      />
    );
    fireEvent.click(screen.getByText('もう一度挑戦'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('戻るボタンでonBackが呼ばれる', () => {
    const onBack = jest.fn();
    render(
      <ChallengeResultScreen
        correctCount={12}
        maxCombo={5}
        onRetry={jest.fn()}
        onBack={onBack}
      />
    );
    fireEvent.click(screen.getByText('タイトルに戻る'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
