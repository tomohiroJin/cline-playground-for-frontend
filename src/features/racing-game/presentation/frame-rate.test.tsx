// 画面の更新頻度が違っても同じ速さで進むことと、裏のタブから戻った時の時計のテスト

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RacingGame from './RacingGame';
import { drawDraftUI } from '../infrastructure/renderer/draft-drawing';
import { drawCountdown, drawHUD } from '../infrastructure/renderer/hud-drawing';
import { movePlayer } from '../domain/player/player';
import { RACE_TIMING } from '../domain/race/constants';

jest.mock('../infrastructure/renderer/canvas-drawing');
jest.mock('../infrastructure/renderer/decoration-drawing');
jest.mock('../infrastructure/renderer/draft-drawing');
jest.mock('../infrastructure/renderer/effect-drawing');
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

/** 次の描画で呼ばれる処理。更新頻度を選べるよう、画面の代わりに手で呼ぶ */
let callbacks: Map<number, FrameRequestCallback>;
let time: number;

/** 1回描画する。前の描画から ms 経ったことにする */
const drawAfter = (ms: number) => {
  const before = Math.floor(time);
  time += ms;
  act(() => { jest.advanceTimersByTime(Math.floor(time) - before); });
  act(() => {
    const due = [...callbacks.values()];
    callbacks.clear();
    due.forEach(callback => callback(time));
  });
};
const play = (hz: number, ms: number) => {
  for (let i = 0; i < Math.round(ms * hz / 1000); i++) drawAfter(1000 / hz);
};

const startFreeRace = () => {
  render(<RacingGame />);
  fireEvent.click(screen.getByText('🏁 スタート!'));
};
const startCampaign = () => {
  render(<RacingGame />);
  fireEvent.click(screen.getByText(/CAMPAIGN/));
  fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
  fireEvent.keyDown(window, { key: 'x' }); // ステージの紹介を飛ばす
};
const p1Moves = () => jest.mocked(movePlayer).mock.calls.filter(([p]) => p.name === 'P1').length;
const countdownElapsed = (): number => jest.mocked(drawCountdown).mock.lastCall![1];
/** 自由対戦の HUD に出しているレースの時間（ms） */
const hudTime = (): number => {
  const [, , , , raceStart, now] = jest.mocked(drawHUD).mock.lastCall!;
  return now! - raceStart;
};
const remainingSec = (): number => {
  const [, minutes, seconds] = document.body.textContent!.match(/TIME\s*(\d+):(\d+)/)!;
  return Number(minutes) * 60 + Number(seconds);
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.mocked(movePlayer).mockImplementation(actualMovePlayer);
  callbacks = new Map();
  time = 0;
  let id = 0;
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
    callbacks.set(++id, callback);
    return id;
  });
  const context = { save: jest.fn(), restore: jest.fn(), translate: jest.fn(), fillText: jest.fn(), clearRect: jest.fn() };
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context as unknown as ReturnType<HTMLCanvasElement['getContext']>);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  localStorage.clear();
});

describe.each([30, 60, 120, 144])('%iHz の画面', (hz) => {
  it('自由対戦の車は、5秒で300回分進む', () => {
    startFreeRace();
    play(hz, RACE_TIMING.COUNTDOWN + 500);
    const before = p1Moves();
    play(hz, 5000);
    expect(Math.abs(p1Moves() - before - 300)).toBeLessThanOrEqual(2);
  });

  it('キャンペーンは、10秒で車が600回分進み、残り時間が10秒減る', () => {
    startCampaign();
    play(hz, RACE_TIMING.COUNTDOWN + 500);
    // チェックポイントの時間延長が入らないよう、車はその場に置く
    jest.mocked(movePlayer).mockImplementation((p, ...rest) => ({ ...actualMovePlayer(p, ...rest), player: p }));
    const moves = p1Moves();
    const remaining = remainingSec();
    play(hz, 10_000);
    expect(Math.abs(p1Moves() - moves - 600)).toBeLessThanOrEqual(2);
    expect(Math.abs(remaining - remainingSec() - 10)).toBeLessThanOrEqual(1);
  });
});

describe('裏のタブから戻った時', () => {
  it('自由対戦のカウントダウンは、続きから進む', () => {
    startFreeRace();
    play(60, 1000);
    const before = countdownElapsed();
    drawAfter(60_000);
    expect(countdownElapsed() - before).toBeLessThan(200);
  });

  it('自由対戦の車はまとめて進まず、レースの時間も進まない', () => {
    startFreeRace();
    play(60, RACE_TIMING.COUNTDOWN + 1000);
    const moves = p1Moves();
    const before = hudTime();
    drawAfter(60_000);
    expect(p1Moves() - moves).toBeLessThanOrEqual(6);
    expect(hudTime() - before).toBeLessThan(200);
  });

  it('カード選択の残り時間は減らない', () => {
    startFreeRace();
    play(60, RACE_TIMING.COUNTDOWN + 200);
    // 最後の区間から最初の区間へ移すと、1周したと判定される
    let frame = 0;
    jest.mocked(movePlayer).mockImplementation((p, ...rest) => {
      const result = actualMovePlayer(p, ...rest);
      if (p.name !== 'P1' || frame >= 2) return result;
      return {
        ...result, player: { ...result.player, checkpointFlags: 0b1111 },
        trackInfo: { ...result.trackInfo, seg: frame++ === 0 ? 15 : 0 },
      };
    });
    play(60, 1000);
    const timer = () => jest.mocked(drawDraftUI).mock.lastCall![3];
    const before = timer();
    expect(before).toBeGreaterThan(13);
    drawAfter(60_000);
    expect(timer()).toBeGreaterThan(before - 0.2);
  });

  it('キャンペーンのカウントダウンは、続きから進む', () => {
    startCampaign();
    play(60, 1000);
    const before = countdownElapsed();
    drawAfter(60_000);
    expect(countdownElapsed() - before).toBeLessThan(200);
  });
});
