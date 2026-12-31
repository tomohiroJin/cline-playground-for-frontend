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

  it('次の目標を1つと、次の作品へ進むボタンが出ること', () => {
    const onStartNext = jest.fn();
    const artwork = {
      id: 'moonlight_dancer',
      filename: 'moonlight_dancer.webp',
      alt: '月明かりのダンサー',
      themeId: 'illustration-gallery' as const,
      hasVideo: true,
    };
    render(
      <ResultScreen
        {...defaultProps}
        nextStep={{ goal: '「海と空」が開館しました', artwork }}
        onStartNext={onStartNext}
      />
    );

    expect(screen.getByTestId('next-goal')).toHaveTextContent('「海と空」が開館しました');
    fireEvent.click(screen.getByRole('button', { name: '次の1枚「月明かりのダンサー」' }));
    expect(onStartNext).toHaveBeenCalledTimes(1);
  });

  it('次の作品が無ければ、目標だけが出ること', () => {
    render(<ResultScreen {...defaultProps} nextStep={{ goal: '達成' }} onStartNext={jest.fn()} />);
    expect(screen.getByTestId('next-goal')).toHaveTextContent('達成');
    expect(screen.queryByRole('button', { name: /次の1枚/ })).not.toBeInTheDocument();
  });

  it('動画のある作品だけ、「この絵を動かす」が出ること', () => {
    const onPlayVideo = jest.fn();
    const { rerender } = render(<ResultScreen {...defaultProps} />);
    expect(screen.queryByRole('button', { name: 'この絵を動かす' })).not.toBeInTheDocument();

    rerender(<ResultScreen {...defaultProps} onPlayVideo={onPlayVideo} />);
    fireEvent.click(screen.getByRole('button', { name: 'この絵を動かす' }));
    expect(onPlayVideo).toHaveBeenCalledTimes(1);
  });
});
