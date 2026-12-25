import React from 'react';
import { render, screen } from '@testing-library/react';
import HyakkiAkatsukiPage from './HyakkiAkatsukiPage';

describe('HyakkiAkatsukiPage（仮ページ）', () => {
  it('題名を見出しとして表示する', () => {
    render(<HyakkiAkatsukiPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・暁 ― 辻をやり過ごす');
  });

  it('準備中であることを伝える', () => {
    render(<HyakkiAkatsukiPage />);

    expect(screen.getByText('ただいま準備中です。')).toBeInTheDocument();
  });
});
