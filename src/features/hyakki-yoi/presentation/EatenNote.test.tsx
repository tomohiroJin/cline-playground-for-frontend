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
});
