import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { INTRO_TEXT } from '../domain/texts';
import IntroScreen from './IntroScreen';

describe('IntroScreen（導入）', () => {
  it('導入の文章を表示する', () => {
    render(<IntroScreen onClose={() => undefined} />);

    expect(screen.getByText(INTRO_TEXT)).toBeInTheDocument();
  });

  it('「絵巻をひらく」を押すと、導入を閉じることを知らせる（読まずに飛ばせる）', async () => {
    const onClose = jest.fn();
    render(<IntroScreen onClose={onClose} />);

    await userEvent.click(screen.getByRole('button', { name: '絵巻をひらく' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
