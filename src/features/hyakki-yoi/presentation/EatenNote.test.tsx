import React from 'react';
import { render, screen } from '@testing-library/react';
import EatenNote from './EatenNote';

describe('EatenNote（虫に喰われた控え）', () => {
  it('写す前は、前半だけを見せ、続きは喰われていると伝える', () => {
    render(<EatenNote hint="先を行くもの" />);

    const note = screen.getByRole('note', { name: '控え「先を行くもの」（続きは虫に喰われている）' });
    expect(note.textContent).toBe('先を行くもの');
  });

  it('写し終えると、続きも見せる', () => {
    render(<EatenNote hint="先を行くもの" riddle="先に立つ青" />);

    expect(screen.getByRole('note', { name: '控え「先を行くもの」「先に立つ青」' })).toHaveTextContent('先を行くもの先に立つ青');
  });

  it('続きの字が1つでも読めたら、読めない字だけを穴にする', () => {
    render(<EatenNote hint="先を行くもの" slots={[{ char: '先', readable: false }, { char: 'に', readable: true }]} />);

    expect(screen.getByRole('note', { name: '控え「先を行くもの」「○に」（○は虫に喰われている）' }).textContent).toBe('先を行くものに');
  });

  it('1字も読めないうちは、続きの長さが分からないように、どの控えでも同じ穴にする', () => {
    render(<EatenNote hint="先を行くもの" slots={[{ char: '先', readable: false }]} />);

    expect([screen.getByRole('note').getAttribute('aria-label'), document.querySelectorAll('[data-readable]').length]).toEqual([
      '控え「先を行くもの」（続きは虫に喰われている）',
      0,
    ]);
  });
});
