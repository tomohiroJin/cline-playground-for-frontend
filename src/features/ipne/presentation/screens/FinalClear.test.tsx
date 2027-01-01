import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { FinalClearScreen } from './FinalClear';

describe('FinalClearScreen', () => {
  const defaultProps = {
    onRetry: jest.fn(),
    onBackToTitle: jest.fn(),
    clearTime: 180000, // 3分
    rating: 'b' as const,
    isNewBest: false,
    result: { stage: 5 as const, cleared: true, time: 180000, level: 20, killCount: 120, maxCombo: 6, surveyCount: 2, knownRecordCount: 4, rewards: [], perks: [], insights: [], titles: ['核の破壊者'] },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('最終クリア画面が正しく表示されること', () => {
    render(<FinalClearScreen {...defaultProps} />);

    // 評価が表示される
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  test('リトライボタンが表示され、クリックでコールバックが呼ばれること', () => {
    const mockRetry = jest.fn();

    render(<FinalClearScreen {...defaultProps} onRetry={mockRetry} />);

    const retryButton = screen.getByRole('button', { name: /もう一度プレイ/i });
    expect(retryButton).toBeInTheDocument();

    fireEvent.click(retryButton);
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });

  test('タイトルに戻るボタンが表示され、クリックでコールバックが呼ばれること', () => {
    const mockBackToTitle = jest.fn();

    render(<FinalClearScreen {...defaultProps} onBackToTitle={mockBackToTitle} />);

    const backButton = screen.getByRole('button', { name: /タイトルに戻る/i });
    expect(backButton).toBeInTheDocument();

    fireEvent.click(backButton);
    expect(mockBackToTitle).toHaveBeenCalledTimes(1);
  });

  test('新記録の場合にNEW BESTバッジが表示されること', () => {
    render(<FinalClearScreen {...defaultProps} isNewBest={true} />);

    expect(screen.getByText(/NEW BEST/i)).toBeInTheDocument();
  });

  test('各評価ランクが正しく表示されること', () => {
    const { rerender } = render(<FinalClearScreen {...defaultProps} rating="s" />);
    expect(screen.getByText('S')).toBeInTheDocument();

    rerender(<FinalClearScreen {...defaultProps} rating="a" />);
    expect(screen.getByText('A')).toBeInTheDocument();

    rerender(<FinalClearScreen {...defaultProps} rating="c" />);
    expect(screen.getByText('C')).toBeInTheDocument();

    rerender(<FinalClearScreen {...defaultProps} rating="d" />);
    expect(screen.getByText('D')).toBeInTheDocument();
  });

  test('今回の結果と称号が表示されること', () => {
    render(<FinalClearScreen {...defaultProps} />);
    expect(screen.getByText('120体')).toBeInTheDocument();
    expect(screen.getByText('★ 核の破壊者')).toBeInTheDocument();
  });

  test('見た結末と、別の結末までの残り件数が分かること', () => {
    const { rerender } = render(<FinalClearScreen {...defaultProps} />);
    expect(screen.getByText(/結末 1 \/ 3\s札/)).toBeInTheDocument();
    expect(screen.getByText(/あと1件読むと、別の結末/)).toBeInTheDocument();

    rerender(<FinalClearScreen {...defaultProps} result={{ ...defaultProps.result, knownRecordCount: 15 }} />);
    expect(screen.getByText(/結末 3 \/ 3\s四人目の席/)).toBeInTheDocument();
    expect(screen.queryByText(/別の結末/)).not.toBeInTheDocument();
  });
});
