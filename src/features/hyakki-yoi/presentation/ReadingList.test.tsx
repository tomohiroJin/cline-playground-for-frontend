import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { INTERLUDES } from '../domain/stories';
import ReadingList from './ReadingList';

describe('ReadingList（読み返す）', () => {
  it('導入と、渡した幕間を並べ、まだ見ていない幕間に印を付ける', () => {
    render(
      <ReadingList interludes={INTERLUDES.slice(0, 2)} seen={['yohaku']} onOpenIntro={() => undefined} onOpenInterlude={() => undefined} />,
    );

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['はじまり', '余白の手', '師の字（未読）']);
  });

  it('選んだものを知らせる', () => {
    const onOpenIntro = jest.fn();
    const onOpenInterlude = jest.fn();
    render(<ReadingList interludes={INTERLUDES} seen={[]} onOpenIntro={onOpenIntro} onOpenInterlude={onOpenInterlude} />);

    fireEvent.click(screen.getByRole('button', { name: 'はじまり' }));
    fireEvent.click(screen.getByRole('button', { name: /^曲がった行/ }));

    expect([onOpenIntro.mock.calls.length, onOpenInterlude.mock.calls]).toEqual([1, [['kodomo']]]);
  });
});
