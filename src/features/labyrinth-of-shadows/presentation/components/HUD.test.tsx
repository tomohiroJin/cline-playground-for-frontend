import React from 'react';
import { render, screen } from '@testing-library/react';
import { HUD } from './HUD';
import type { HUDData } from '../hud-data';

const BASE_HUD: HUDData = {
  keys: 0, req: 2, escaping: false, maxL: 5, lives: 5, stamina: 100, time: 200, score: 0,
  eNear: 0, hide: false, canHide: false, energy: 100, highScore: 0, stones: 3, sprinting: false,
  tool: 'candle', omen: '霧の夜', boostActive: false,
};

describe('HUD の道具と今夜の気配', () => {
  test('手に持った道具と、今夜の気配が表示される', () => {
    render(<HUD h={BASE_HUD} onPause={jest.fn()} />);
    expect(screen.getByText('青い蝋燭')).toBeInTheDocument();
    expect(screen.getByText('霧の夜')).toBeInTheDocument();
  });
});

test.each([
  [false, false, '隠れゲージ'],
  [false, true, '隠れられる'],
  [true, true, '隠れ中'],
])('隠れ中=%s・隠れ場所の中=%s のとき「%s」と表示する', (hide, canHide, label) => {
  render(<HUD h={{ ...BASE_HUD, hide, canHide }} onPause={jest.fn()} />);
  expect(screen.getByText(label)).toBeInTheDocument();
});

test('最後の鍵を取ると、目的の表示が「扉へ逃げろ！」に変わる', () => {
  render(<HUD h={{ ...BASE_HUD, keys: 2, escaping: true }} onPause={jest.fn()} />);
  expect(screen.getByText('扉へ逃げろ！')).toBeInTheDocument();
  expect(screen.queryByText('鍵を集めろ')).not.toBeInTheDocument();
});
