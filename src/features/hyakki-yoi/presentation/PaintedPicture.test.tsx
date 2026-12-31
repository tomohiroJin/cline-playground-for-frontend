import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PaintedPicture from './PaintedPicture';

const PAINTING = { src: 'oni.webp', alt: '青い鬼が歩いている。' };
const PICTURE = [
  [true, false],
  [false, true],
];

const renderPicture = (props: Partial<React.ComponentProps<typeof PaintedPicture>> = {}) =>
  render(<PaintedPicture painting={PAINTING} picture={PICTURE} inkSize={8} {...props} />);
const getImage = () => screen.getByRole('img', { name: PAINTING.alt });

describe('PaintedPicture（彩色の絵）', () => {
  it('読み込むまではドット絵を見せ、読み込めたら彩色の絵を見せる', () => {
    const { container } = renderPicture();
    const before = getImage().getAttribute('data-loaded');

    fireEvent.load(getImage());

    expect([container.querySelectorAll('[data-ink="true"]').length, before, getImage().getAttribute('data-loaded')]).toEqual([
      2,
      'false',
      'true',
    ]);
  });

  it('読み込めないときは、ドット絵のままにする', () => {
    const { container } = renderPicture();

    fireEvent.error(getImage());

    expect([screen.queryByRole('img'), container.querySelectorAll('[data-ink="true"]').length]).toEqual([null, 2]);
  });

  it('場所を先に取れるよう、絵の大きさを指定する', () => {
    renderPicture();

    expect([getImage().getAttribute('width'), getImage().getAttribute('height')]).toEqual(['720', '960']);
  });

  it.each([
    [true, 'lazy'],
    [false, 'eager'],
  ])('lazy が %s なら、読み込みは %s', (lazy, expected) => {
    renderPicture({ lazy });

    expect(getImage()).toHaveAttribute('loading', expected);
  });
});
