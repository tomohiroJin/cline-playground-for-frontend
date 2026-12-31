/**
 * 原始進化録 - PRIMAL PATH - タイムアタックの時間切れ（画面をまたぐ動き）
 */
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import PrimalPathGame from './PrimalPathGame';

const SECOND = 1000;
const TIME_LIMIT = 600 * SECOND;

/** 指定した時間だけ進める */
function advance(ms: number): void {
  act(() => { jest.advanceTimersByTime(ms); });
}

/** タイムアタックを始めて、最初の進化選択画面まで進む */
function startTimeTrial(): void {
  render(<PrimalPathGame />);
  fireEvent.click(screen.getByText('⚔️ チャレンジ'));
  fireEvent.click(screen.getByText('生存競争'));
  fireEvent.click(screen.getByText('⚔️ 開始'));
  fireEvent.click(screen.getByText(/血の祖/));
  expect(screen.getByText('進化を選べ')).toBeInTheDocument();
}

describe('タイムアタックの時間切れ', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
    // 進化カードの抽選を固定する
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('進化選択画面のまま時間が来たら負けになる', () => {
    startTimeTrial();

    advance(TIME_LIMIT - 2 * SECOND);
    expect(screen.getByText('進化を選べ')).toBeInTheDocument();

    advance(3 * SECOND);
    expect(screen.queryByText('進化を選べ')).not.toBeInTheDocument();
    expect(screen.getByText('制限時間が切れた')).toBeInTheDocument();
  });

  it('戦闘以外の画面でも残り時間が見える', () => {
    startTimeTrial();
    advance(60 * SECOND);
    expect(screen.getByText('⏱️ 9:00')).toBeInTheDocument();
  });
});
