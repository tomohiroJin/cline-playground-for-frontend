import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ResultScreen from './ResultScreen';
import { PuzzleScore } from '../../domain/types';

describe('ResultScreen', () => {
  const mockScore: PuzzleScore = {
    totalScore: 7250,
    moveCount: 42,
    elapsedTime: 225,
    hintUsed: false,
    division: 4,
    rank: '★★☆',
    standardMoves: 100,
    standardSeconds: 150,
  };

  const defaultProps = {
    imageAlt: 'snowy_mountain_ukiyoe',
    division: 4,
    score: mockScore,
    isBestScore: false,
    onRetry: jest.fn(),
    onBackToSetup: jest.fn(),
  };

  it('スコア情報が正しく表示されること', () => {
    render(<ResultScreen {...defaultProps} />);

    expect(screen.getByText('作品を収蔵しました')).toBeInTheDocument();
    expect(screen.getByText('鑑定評価')).toBeInTheDocument();
    expect(screen.getByText('snowy_mountain_ukiyoe')).toBeInTheDocument();
    expect(screen.getByText('4×4')).toBeInTheDocument();
    expect(screen.getByText('03:45 / 目安 02:30')).toBeInTheDocument();
    expect(screen.getByText('42手 / 目安 100手')).toBeInTheDocument();
    expect(screen.getByText('7,250')).toBeInTheDocument();
    expect(screen.getByText('★★☆')).toBeInTheDocument();
  });

  it('ベストスコア更新時にバッジが表示されること', () => {
    render(<ResultScreen {...defaultProps} isBestScore={true} />);

    expect(screen.getByText('ベストスコア更新！')).toBeInTheDocument();
  });

  it('ベストスコア未更新時にバッジが表示されないこと', () => {
    render(<ResultScreen {...defaultProps} isBestScore={false} />);

    expect(screen.queryByText('ベストスコア更新！')).not.toBeInTheDocument();
  });

  it('もう一度ボタンがクリックできること', () => {
    const onRetry = jest.fn();
    render(<ResultScreen {...defaultProps} onRetry={onRetry} />);

    fireEvent.click(screen.getByText('もう一度'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('設定に戻るボタンがクリックできること', () => {
    const onBackToSetup = jest.fn();
    render(<ResultScreen {...defaultProps} onBackToSetup={onBackToSetup} />);

    fireEvent.click(screen.getByText('設定に戻る'));
    expect(onBackToSetup).toHaveBeenCalledTimes(1);
  });

  it('シェアボタンが表示されること', () => {
    render(<ResultScreen {...defaultProps} />);

    expect(screen.getByLabelText('シェアする')).toBeInTheDocument();
  });

  it('challengeMedal 指定時はメダルを表示する', () => {
    render(<ResultScreen {...defaultProps} challengeMedal="gold" />);

    expect(screen.getByText(/鑑定メダル/)).toBeInTheDocument();
    expect(screen.getByText('金')).toBeInTheDocument();
  });

  it('challengeMedal 未指定時はメダルを表示しない', () => {
    render(<ResultScreen {...defaultProps} />);

    expect(screen.queryByText(/鑑定メダル/)).not.toBeInTheDocument();
  });
});
