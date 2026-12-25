jest.mock('tone', () => ({
  Synth: jest.fn(() => ({ toDestination: jest.fn().mockReturnThis(), triggerAttackRelease: jest.fn() })),
  PolySynth: jest.fn(() => ({ toDestination: jest.fn().mockReturnThis(), triggerAttackRelease: jest.fn() })),
  start: jest.fn(),
  now: jest.fn(() => 0),
}));
jest.mock('../infrastructure/audio/audio-actions', () => {
  const actions = { onInit: jest.fn() };
  const silent = new Proxy(actions, { get: (target, key) => (key === 'onInit' ? target.onInit : () => undefined) });
  return { createDefaultAudioActions: () => silent };
});

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import AgileQuizSugorokuPage from './AgileQuizSugorokuPage';
import { INITIAL_GAME_STATS } from '../domain/constants';
import { createSprintSummaryData } from '../domain/testing/test-factories';
import { createDefaultAudioActions } from '../infrastructure/audio/audio-actions';
import { SaveRepository, SAVE_VERSION } from '../infrastructure/storage/save-repository';
import { LocalStorageAdapter } from '../infrastructure/storage/local-storage-adapter';

describe('AgileQuizSugorokuPage', () => {
  // jsdom は window.scrollTo を実装していない
  let scrollTo: jest.SpyInstance;
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });
  afterEach(() => { jest.useRealTimers(); scrollTo.mockRestore(); });

  it('画面と問題が変わると先頭に戻り、回答しただけでは動かない', () => {
    render(<AgileQuizSugorokuPage />);
    scrollTo.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Challenge' }));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);

    scrollTo.mockClear();
    fireEvent.keyDown(window, { key: '1' });
    act(() => { jest.advanceTimersByTime(500); });
    expect(scrollTo).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('チャレンジモードは1問目からタイマーが進む', () => {
    render(<AgileQuizSugorokuPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Challenge' }));
    expect(screen.getByRole('timer')).toHaveTextContent('15');

    act(() => { jest.advanceTimersByTime(3000); });

    expect(screen.getByRole('timer')).toHaveTextContent('12');
  });

  it.each([1, 5])('%iスプリントを選ぶと、開始画面とクイズの見出しにその数が出る', (count) => {
    render(<AgileQuizSugorokuPage />);
    fireEvent.click(screen.getByRole('button', { name: String(count) }));
    fireEvent.keyDown(window, { key: 'Enter' });
    act(() => { jest.advanceTimersByTime(1000); });
    // 開始前のストーリーを飛ばす
    fireEvent.click(screen.getByRole('button', { name: 'スキップ' }));
    act(() => { jest.advanceTimersByTime(1000); });
    expect(screen.getByText(`/${count}`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Begin Sprint 1/ }));
    act(() => { jest.advanceTimersByTime(1000); });
    expect(screen.getByText(`Sprint 1/${count}`)).toBeInTheDocument();
  });

  it('続きから始めても、音を使えるようにする', () => {
    new SaveRepository(new LocalStorageAdapter()).save({
      version: SAVE_VERSION,
      timestamp: 0,
      sprintCount: 3,
      currentSprint: 1,
      stats: { totalCorrect: 2, totalQuestions: 4, speeds: [3, 4, 5, 6], debt: 0, combo: 0, maxCombo: 1, emergencyCount: 0, emergencySuccess: 0 },
      log: [],
      usedQuestions: {},
      tagStats: {},
      incorrectQuestions: [],
    });
    const { onInit } = createDefaultAudioActions();
    render(<AgileQuizSugorokuPage />);
    (onInit as jest.Mock).mockClear();
    fireEvent.click(screen.getByRole('button', { name: /続きから/ }));
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it('負債を返済して始めると、そのスプリントの間は負債が半分・制限時間が短くなる', () => {
    new SaveRepository(new LocalStorageAdapter()).save({
      version: SAVE_VERSION, timestamp: 0, sprintCount: 3, currentSprint: 1, difficulty: 'hard',
      stats: { ...INITIAL_GAME_STATS, totalCorrect: 4, totalQuestions: 7, debt: 21 },
      log: [createSprintSummaryData({ debt: 21 })],
      usedQuestions: {}, tagStats: {}, incorrectQuestions: [],
    });
    render(<AgileQuizSugorokuPage />);
    fireEvent.click(screen.getByRole('button', { name: /続きから/ }));
    act(() => { jest.advanceTimersByTime(1000); });
    fireEvent.click(screen.getByRole('button', { name: /負債を返済して始める/ }));
    expect(screen.getByRole('timer')).toHaveTextContent(/^8$/);
    expect(screen.getByText('⚠ 10pt')).toBeInTheDocument();

    // 2問目も短いまま
    fireEvent.keyDown(window, { key: '1' });
    act(() => { jest.advanceTimersByTime(1000); });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByRole('timer')).toHaveTextContent(/^8$/);
  });
});
