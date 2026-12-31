import React from 'react';
import { render, screen } from '@testing-library/react';
import ClueGuide from './ClueGuide';

describe('ClueGuide（数字の読み方）', () => {
  it('「2 1」の例を、盤と同じマスの絵で示す', () => {
    render(<ClueGuide />);

    const example = screen.getByRole('img', { name: '2マス塗り、1マスあけて、1マス塗る' });

    expect([...example.children].map((cell) => cell.getAttribute('data-filled'))).toEqual(['true', 'true', 'false', 'true']);
  });
});
