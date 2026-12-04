/**
 * 絵を1つの svg で描く部品のテスト
 */
import React from 'react';
import { render } from '@testing-library/react';
import { ArtIcon } from './ArtIcon';
import type { ArtRenderer } from './card-art';

const dummyArt: ArtRenderer = () => (
  <g>
    <circle cx="50" cy="50" r="30" fill="#fff" />
  </g>
);

describe('ArtIcon', () => {
  it('viewBox 0 0 100 100・読み上げから隠す・data-art に渡した id を出す', () => {
    const { container } = render(<ArtIcon art={dummyArt} artId="ballista" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('viewBox')).toBe('0 0 100 100');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(svg?.getAttribute('data-art')).toBe('ballista');
    expect(svg?.querySelector('circle')).not.toBeNull();
  });

  it('残りの属性（data-mark など）はそのまま渡す', () => {
    const { container } = render(
      <ArtIcon art={dummyArt} artId="grunt" data-mark="x" opacity={0.75} />
    );
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('data-mark')).toBe('x');
    expect(svg?.getAttribute('opacity')).toBe('0.75');
  });
});
