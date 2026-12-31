/**
 * KeystoneScreen のテスト
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { KeystoneScreen } from './KeystoneScreen';
import { KEYSTONES } from '../../domain/constants/keystone';
import { makeRun } from '../../__tests__/test-helpers';

describe('KeystoneScreen', () => {
  const picks = KEYSTONES.slice(0, 3);

  it('提示された3つのキーストーン名を表示する', () => {
    render(<KeystoneScreen run={makeRun()} picks={picks} dispatch={jest.fn()} playSfx={jest.fn()} />);
    for (const k of picks) {
      expect(screen.getByText(k.nm, { exact: false })).toBeInTheDocument();
    }
  });

  it('クリックで SELECT_KEYSTONE を id 付きで dispatch する', () => {
    const dispatch = jest.fn();
    render(<KeystoneScreen run={makeRun()} picks={picks} dispatch={dispatch} playSfx={jest.fn()} />);
    fireEvent.click(screen.getByText(picks[0].nm, { exact: false }));
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'SELECT_KEYSTONE', id: picks[0].id }),
    );
  });

  it('今の HP と、能力値が変わるキーストーンの選んだ後の値が出る', () => {
    const run = makeRun({ hp: 33, mhp: 80, atk: 10, def: 4 });
    const doubleEdge = KEYSTONES.filter(k => k.id === 'double_edge');
    render(<KeystoneScreen run={run} picks={doubleEdge} dispatch={jest.fn()} playSfx={jest.fn()} />);
    expect(screen.getByText('33/80')).toBeInTheDocument();
    expect(screen.getByText('ATK 10→22')).toBeInTheDocument();
    expect(screen.getByText('DEF 4→0')).toBeInTheDocument();
  });
});
