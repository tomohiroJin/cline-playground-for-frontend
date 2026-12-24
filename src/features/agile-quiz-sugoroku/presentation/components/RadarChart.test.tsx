// tone モジュールのモック（ESM パッケージのため Jest で変換できない）
jest.mock('tone', () => ({
  Synth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  NoiseSynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  start: jest.fn(),
  getContext: jest.fn(),
}));

import React from 'react';
import { render, screen } from '@testing-library/react';
import { RadarChart } from './RadarChart';

// styled-components のアニメーション警告を抑制
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  jest.restoreAllMocks();
});

describe('RadarChart', () => {
  it('SVGが描画される', () => {
    const data = [
      { label: '正答率', value: 0.7 },
      { label: '速度', value: 0.5 },
      { label: '安定度', value: 0.6 },
    ];
    const { container } = render(<RadarChart data={data} />);

    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
  });

  it('ラベルが表示される', () => {
    const data = [
      { label: '正答率', value: 0.7 },
      { label: '速度', value: 0.5 },
      { label: '安定度', value: 0.6 },
    ];
    render(<RadarChart data={data} />);

    expect(screen.getByText('正答率')).toBeInTheDocument();
    expect(screen.getByText('速度')).toBeInTheDocument();
    expect(screen.getByText('安定度')).toBeInTheDocument();
  });

  it('指定サイズで描画される', () => {
    const data = [
      { label: 'A', value: 0.5 },
      { label: 'B', value: 0.5 },
      { label: 'C', value: 0.5 },
    ];
    const { container } = render(<RadarChart data={data} size={300} />);

    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('300');
    expect(svg?.getAttribute('height')).toBe('300');
  });
});
