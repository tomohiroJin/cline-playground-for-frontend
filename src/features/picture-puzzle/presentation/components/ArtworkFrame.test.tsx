import React from 'react';
import { render, screen } from '@testing-library/react';
import ArtworkFrame from './ArtworkFrame';
import { ArtworkStatus } from '../../domain/collection/types';
import { formatElapsedTime } from '../utils/format-elapsed-time';

const collected: ArtworkStatus = {
  imageId: 'moonlight_dancer',
  title: '月明かりのダンサー',
  filename: 'moonlight_dancer.webp',
  isCollected: true,
  bestRank: '★★★',
  bestScore: 5000,
  bestTime: 80,
  bestMoves: 40,
  clearCount: 3,
  achievements: [
    { division: 3, rank: '★☆☆' },
    { division: 4, rank: '★★★' },
  ],
  medals: [],
  lastClearDate: '2026-07-05T00:00:00.000Z',
};

const notCollected: ArtworkStatus = {
  imageId: 'unseen',
  title: '未収蔵の作品',
  filename: 'unseen.webp',
  isCollected: false,
  bestScore: 0,
  clearCount: 0,
  achievements: [],
  medals: [],
};

describe('ArtworkFrame', () => {
  it('収蔵済みは画像と鑑定評価を表示する', () => {
    render(<ArtworkFrame artwork={collected} />);
    const img = screen.getByAltText('月明かりのダンサー') as HTMLImageElement;
    expect(img.src).toContain('/images/default/moonlight_dancer.webp');
    expect(screen.getByText('★★★')).toBeInTheDocument();
  });

  it('未収蔵は空フレーム（画像なし）を表示する', () => {
    render(<ArtworkFrame artwork={notCollected} />);
    expect(screen.queryByAltText('未収蔵の作品')).not.toBeInTheDocument();
    expect(screen.getByText('未収蔵')).toBeInTheDocument();
  });

  it('収蔵済みはベストスコア・タイム・手数を表示する', () => {
    render(<ArtworkFrame artwork={collected} />);
    const expected = `${collected.bestScore.toLocaleString()}pts ・ ${formatElapsedTime(collected.bestTime!)} ・ ${collected.bestMoves}手`;
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it('鑑定チャレンジのメダルを難易度ごとに表示する', () => {
    render(
      <ArtworkFrame
        artwork={{
          ...collected,
          medals: [
            { imageId: 'moonlight_dancer', division: 3, medal: 'silver' },
            { imageId: 'moonlight_dancer', division: 4, medal: 'gold' },
          ],
        }}
      />
    );
    expect(screen.getByText('鑑定メダル 銀 3×3・金 4×4')).toBeInTheDocument();
  });

  it('メダルがなければ、メダルの行を出さない', () => {
    render(<ArtworkFrame artwork={collected} />);
    expect(screen.queryByText(/鑑定メダル/)).not.toBeInTheDocument();
  });

  it('達成した難易度が、それぞれのランクと一緒に分かる', () => {
    render(<ArtworkFrame artwork={collected} />);
    expect(screen.getByText('3×3 ★☆☆')).toBeInTheDocument();
    expect(screen.getByText('4×4 ★★★')).toBeInTheDocument();
  });
});
