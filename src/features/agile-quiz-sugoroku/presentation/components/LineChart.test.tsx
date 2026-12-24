import React from 'react';
import { render, screen } from '@testing-library/react';
import { LineChart } from './LineChart';

describe('LineChart', () => {
  it('データが空の場合にメッセージが表示される', () => {
    render(<LineChart data={[]} />);
    expect(screen.getByText('データがありません')).toBeInTheDocument();
  });

  it('データがある場合にSVGが描画される', () => {
    const { container } = render(<LineChart data={[50, 70, 80]} />);
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
  });

  it('データポイントの数だけ円が描画される', () => {
    const { container } = render(<LineChart data={[50, 70, 80]} />);
    const circles = container.querySelectorAll('circle');
    expect(circles).toHaveLength(3);
  });
});
