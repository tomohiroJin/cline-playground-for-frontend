import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ENDING_TEXT } from '../domain/texts';
import EndingScreen from './EndingScreen';

describe('EndingScreen（結末）', () => {
  it('結末の文章を、縦書きで表示する', () => {
    render(<EndingScreen onClose={() => undefined} />);

    expect(screen.getByText(ENDING_TEXT)).toHaveStyle({ 'writing-mode': 'vertical-rl' });
  });

  it('赤い円を置く', () => {
    render(<EndingScreen onClose={() => undefined} />);

    expect(screen.getByRole('img', { name: '巻末の赤い円' })).toBeInTheDocument();
  });

  it('ボタンで閉じられる（読まずに飛ばせる）', () => {
    const onClose = jest.fn();
    render(<EndingScreen onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
