import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { INTRO_SCENES } from '../domain/stories';
import IntroScreen from './IntroScreen';

const goToLast = () => {
  fireEvent.click(screen.getByRole('button', { name: 'つづき' }));
  fireEvent.click(screen.getByRole('button', { name: 'つづき' }));
};

describe('IntroScreen（導入）', () => {
  it('導入の最初の場面から始まる', () => {
    render(<IntroScreen rereading={false} onClose={() => undefined} />);

    expect(screen.getByText(INTRO_SCENES[0]?.text ?? '')).toBeInTheDocument();
  });

  it.each([
    ['はじめて読むとき', false, '絵巻をひらく'],
    ['読み返すとき', true, '絵巻へ戻る'],
  ])('%sは、最後の場面のボタンで閉じる', (_, rereading, name) => {
    const onClose = jest.fn();
    render(<IntroScreen rereading={rereading} onClose={onClose} />);
    goToLast();

    fireEvent.click(screen.getByRole('button', { name }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
