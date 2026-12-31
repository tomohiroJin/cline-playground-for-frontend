import React from 'react';
import { render, screen } from '@testing-library/react';
import { HUD } from './HUD';
import type { HUDData } from '../hud-data';

const BASE_HUD: HUDData = {
  keys: 0, req: 2, maxL: 5, lives: 5, stamina: 100, time: 200, score: 0,
  eNear: 0, hide: false, canHide: false, energy: 100, highScore: 0, stones: 3, sprinting: false,
  speedCharges: 2, boostActive: false,
};

describe('HUD 加速チャージ表示', () => {
  test('加速の絵とストック数が表示される', () => {
    render(<HUD h={BASE_HUD} onPause={jest.fn()} />);
    expect(screen.getByRole('img', { name: '加速' })).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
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
