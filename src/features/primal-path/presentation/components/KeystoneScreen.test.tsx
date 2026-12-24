/**
 * KeystoneScreen のテスト
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { KeystoneScreen } from './KeystoneScreen';
import { KEYSTONES } from '../../domain/constants/keystone';

describe('KeystoneScreen', () => {
  const picks = KEYSTONES.slice(0, 3);

  it('提示された3つのキーストーン名を表示する', () => {
    render(<KeystoneScreen picks={picks} dispatch={jest.fn()} playSfx={jest.fn()} />);
    for (const k of picks) {
      expect(screen.getByText(k.nm, { exact: false })).toBeInTheDocument();
    }
  });

  it('クリックで SELECT_KEYSTONE を id 付きで dispatch する', () => {
    const dispatch = jest.fn();
    render(<KeystoneScreen picks={picks} dispatch={dispatch} playSfx={jest.fn()} />);
    fireEvent.click(screen.getByText(picks[0].nm, { exact: false }));
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'SELECT_KEYSTONE', id: picks[0].id }),
    );
  });
});
