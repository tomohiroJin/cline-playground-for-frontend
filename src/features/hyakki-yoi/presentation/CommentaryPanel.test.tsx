import React from 'react';
import { render, screen } from '@testing-library/react';
import type { Commentary } from '../domain/texts';
import CommentaryPanel from './CommentaryPanel';

const COMMENTARY: Commentary = {
  labels: ['古典', '民俗の聞き書き'],
  body: '解説の本文。',
  akatsukiLine: '顔は見ていない。',
};

describe('CommentaryPanel（解説文）', () => {
  it('解説文の本文を表示する', () => {
    render(<CommentaryPanel commentary={COMMENTARY} />);

    expect(screen.getByText('解説の本文。')).toBeInTheDocument();
  });

  it('区分ラベルを〔〕で囲んで表示する', () => {
    render(<CommentaryPanel commentary={COMMENTARY} />);

    expect(screen.getByText('〔古典〕〔民俗の聞き書き〕')).toBeInTheDocument();
  });

  it('末尾に「暁の帖では：…」の1行を付ける', () => {
    render(<CommentaryPanel commentary={COMMENTARY} />);

    expect(screen.getByText('暁の帖では：顔は見ていない。')).toBeInTheDocument();
  });
});
