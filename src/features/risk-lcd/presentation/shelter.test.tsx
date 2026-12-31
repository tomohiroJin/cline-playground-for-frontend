/**
 * 避難所の回数制限を、実際の画面を通して確かめる
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RiskLcdGame from './RiskLcdGame';
import { setupMockAudioContext } from '../__tests__/test-helpers';
import { ANNOUNCE_BASE_MS } from './ui-config';

setupMockAudioContext();

const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const waitFor = (text: string) => {
  for (let i = 0; i < 100 && !screen.queryByText(text); i++) wait(100);
  expect(screen.getByText(text)).toBeInTheDocument();
};

describe('避難所の回数制限', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    // 避難所も障害も、左のレーンに固定する
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('残り回数を見出しに出し、2回防ぐと普通のレーンに戻り、3回目は倒れる', () => {
    localStorage.setItem('rlcd12', JSON.stringify({ plays: 3, sty: ['standard', 'highrisk'], eq: ['highrisk'] }));
    render(<RiskLcdGame />);
    fireEvent.click(screen.getByText('GAME START'));
    wait(ANNOUNCE_BASE_MS);
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByText('避難あと2')).toBeInTheDocument();

    waitFor('避難あと1');
    expect(screen.getByText('避難 残り1')).toBeInTheDocument();
    waitFor('避難所 終了');
    expect(screen.queryByText(/避難あと/)).not.toBeInTheDocument();
    expect(screen.getByText('×1')).toBeInTheDocument();

    waitFor('GAME OVER');
  });
});
