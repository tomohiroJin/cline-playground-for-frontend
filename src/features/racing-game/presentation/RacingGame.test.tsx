// 自由対戦の画面とゲームループのテスト（描画は記録用の関数に差し替える）

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RacingGame from './RacingGame';
import { drawDraftUI } from '../infrastructure/renderer/canvas-drawing';
import { drawCountdown, drawHUD } from '../infrastructure/renderer/hud-drawing';
import { soundEngine } from '../infrastructure/audio/sound-engine';
import { movePlayer } from '../domain/player/player';
import type { Player } from '../domain/player/types';
import type { TrackInfo } from '../domain/track/types';
import { RACE_TIMING } from '../domain/race/constants';

jest.mock('../infrastructure/renderer/canvas-drawing');
jest.mock('../infrastructure/renderer/hud-drawing');
jest.mock('../../../shared/storage/score-storage', () => ({
  saveScore: jest.fn(() => Promise.resolve()),
  getHighScore: jest.fn(() => Promise.resolve(0)),
}));
jest.mock('../domain/player/player', () => {
  const actual = jest.requireActual('../domain/player/player');
  return { ...actual, movePlayer: jest.fn(actual.movePlayer) };
});

const actualMovePlayer = jest.requireActual<typeof import('../domain/player/player')>('../domain/player/player').movePlayer;
const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const pressKey = (key: string) => {
  fireEvent.keyDown(window, { key });
  fireEvent.keyUp(window, { key });
};
/** 最後に描いたカウントダウンの経過時間（ms） */
const countdownElapsed = (): number => jest.mocked(drawCountdown).mock.lastCall![1];
/** 最後に描いたカード選択の残り時間（秒）と、選んでいる人の名前 */
const draftView = () => {
  const [, , , timer, , playerName] = jest.mocked(drawDraftUI).mock.lastCall!;
  return { timer, playerName };
};

/** 次の2フレームで、指定した名前のプレイヤーだけを1周させる */
const completeLap = (name: string) => {
  let frame = 0;
  jest.mocked(movePlayer).mockImplementation((p, ...rest) => {
    const result = actualMovePlayer(p, ...rest);
    if (p.name !== name || frame >= 2) return result;
    const player: Player = { ...result.player, checkpointFlags: 0b1111 };
    // 最後の区間 → 最初の区間へ移ると、1周したと判定される
    const trackInfo: TrackInfo = { ...result.trackInfo, seg: frame === 0 ? 15 : 0 };
    frame++;
    return { ...result, player, trackInfo };
  });
  advance(100);
};

const startRace = (modeLabel?: string) => {
  render(<RacingGame />);
  if (modeLabel) fireEvent.click(screen.getByText(modeLabel));
  fireEvent.click(screen.getByText('🏁 スタート!'));
};

describe('RacingGame', () => {
  let getContext: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.mocked(movePlayer).mockImplementation(actualMovePlayer);
    const context = { save: jest.fn(), restore: jest.fn(), translate: jest.fn(), fillText: jest.fn(), clearRect: jest.fn() };
    getContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(context as unknown as ReturnType<HTMLCanvasElement['getContext']>);
  });

  afterEach(() => {
    getContext.mockRestore();
    jest.useRealTimers();
  });

  it('カウントダウン中にポーズすると、残り時間が止まり、再開すると続きから進む', () => {
    startRace();
    advance(1000);
    const before = countdownElapsed();

    pressKey('p');
    advance(10000);
    expect(countdownElapsed()).toBeLessThan(before + 100);

    pressKey('p');
    advance(500);
    expect(countdownElapsed()).toBeLessThan(before + 700);
    expect(drawHUD).not.toHaveBeenCalled(); // まだレースに入っていない

    advance(RACE_TIMING.COUNTDOWN);
    expect(drawHUD).toHaveBeenCalled();
  });

  it('カード選択中にポーズすると、残り時間が止まり、再開しても減らない', () => {
    startRace();
    advance(RACE_TIMING.COUNTDOWN + 200);
    completeLap('P1');
    advance(1000);
    const before = draftView().timer;
    expect(before).toBeGreaterThan(13);

    pressKey('p');
    advance(10000);
    pressKey('p');
    advance(100);

    expect(draftView().timer).toBeGreaterThan(before - 0.5);
  });

  it('2人対戦では、1周した人だけがカードを選ぶ', () => {
    startRace();
    advance(RACE_TIMING.COUNTDOWN + 200);
    completeLap('P2');
    expect(draftView().playerName).toBe('P2');

    // P1 のキーでは選べない
    pressKey('w');
    advance(1000);
    expect(jest.mocked(drawDraftUI).mock.lastCall![7]).toBe(false);

    // P2 が決めるとレースへ戻り、P1 の番は来ない
    fireEvent.keyDown(window, { key: 'Enter' });
    advance(1000);
    fireEvent.keyUp(window, { key: 'Enter' });
    jest.mocked(drawDraftUI).mockClear();
    advance(1000);
    expect(drawDraftUI).not.toHaveBeenCalled();
  });

  it('キャンペーンの音量スライダーはエンジン音にも効き、戻ると自由対戦の音量に戻る', () => {
    const setVolume = jest.spyOn(soundEngine, 'setVolume');
    render(<RacingGame />);
    fireEvent.click(screen.getByText(/CAMPAIGN/));
    fireEvent.click(screen.getByLabelText('OPTIONS'));

    fireEvent.change(screen.getByLabelText('マスター音量'), { target: { value: '0' } });
    expect(setVolume).toHaveBeenLastCalledWith(0);
    fireEvent.change(screen.getByLabelText('マスター音量'), { target: { value: '80' } });
    expect(setVolume).toHaveBeenLastCalledWith(0.5); // 既定の 80% で、自由対戦の既定と同じ大きさ

    fireEvent.change(screen.getByLabelText('マスター音量'), { target: { value: '0' } });
    fireEvent.click(screen.getByText('CLOSE'));
    fireEvent.click(screen.getByText('BACK TO MENU'));
    expect(setVolume).toHaveBeenLastCalledWith(0.5);
  });

  it('キャンペーンのレース中に、タッチ用のボタンで曲がれる', () => {
    render(<RacingGame />);
    fireEvent.click(screen.getByText(/CAMPAIGN/));
    expect(screen.queryByRole('button', { name: '◀' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
    pressKey('x'); // ステージの紹介を飛ばす
    advance(RACE_TIMING.COUNTDOWN + 200);

    const angle = () => jest.mocked(movePlayer).mock.lastCall![0].angle;
    const straight = angle();
    fireEvent.touchStart(screen.getByRole('button', { name: '◀' }));
    advance(100);
    const turned = angle();
    expect(turned).toBeLessThan(straight);

    fireEvent.touchEnd(screen.getByRole('button', { name: '◀' }));
    advance(16);
    const released = angle();
    advance(100);
    expect(angle()).toBe(released);
  });
});
