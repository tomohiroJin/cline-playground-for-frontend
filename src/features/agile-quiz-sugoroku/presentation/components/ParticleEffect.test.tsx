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
import { render } from '@testing-library/react';
import { ParticleEffect } from './ParticleEffect';

// styled-components のアニメーション警告を抑制
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  jest.restoreAllMocks();
});

describe('ParticleEffect', () => {
  it('指定数のパーティクルが表示される', () => {
    const { container } = render(<ParticleEffect count={5} />);

    // useEffect 内で setState が呼ばれるので、パーティクルが描画される
    const particles = container.querySelectorAll('div > div');
    // コンテナ + パーティクル5個
    expect(particles.length).toBeGreaterThanOrEqual(5);
  });

  it('countを省略するとデフォルトの18個が生成される', () => {
    const { container } = render(<ParticleEffect />);
    const particles = container.querySelectorAll('div > div');
    expect(particles.length).toBeGreaterThanOrEqual(18);
  });
});
