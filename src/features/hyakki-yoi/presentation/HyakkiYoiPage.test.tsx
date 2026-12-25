import React from 'react';
import { render, screen } from '@testing-library/react';
import HyakkiYoiPage from './HyakkiYoiPage';

describe('HyakkiYoiPage（仮ページ）', () => {
  it('題名を見出しとして表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・宵 ― 絵巻を写す');
  });

  it('準備中であることを伝える', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByText('ただいま準備中です。')).toBeInTheDocument();
  });
});
