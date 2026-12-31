// キャンペーンの分岐ルートと HARD が、メニューから画面を操作して届くことのテスト

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RacingGame from '../../presentation/RacingGame';
import { movePlayer } from '../../domain/player/player';
import { createInitialProgress, updateBestRecord } from '../../domain/race/campaign-progress';
import type { StageId } from '../../domain/race/stage';
import { RACE_TIMING } from '../../domain/race/constants';
import { COURSES } from '../../domain/track/course';

jest.mock('../../infrastructure/renderer/canvas-drawing');
jest.mock('../../infrastructure/renderer/decoration-drawing');
jest.mock('../../infrastructure/renderer/effect-drawing');
jest.mock('../../infrastructure/renderer/hud-drawing');
jest.mock('../../domain/player/player', () => {
  const actual = jest.requireActual('../../domain/player/player');
  return { ...actual, movePlayer: jest.fn(actual.movePlayer) };
});

const STORAGE_KEY = 'racing-campaign-progress-v1';
const STAGE_IDS: readonly StageId[] = [1, 2, 3, 4, 5, 6, 7, 8];

/** 指定のステージまでクリアした保存を置く */
const saveClearedUpTo = (last: number) => {
  let progress = createInitialProgress();
  for (const id of STAGE_IDS.filter(i => i <= last)) {
    progress = updateBestRecord(progress, id, { bestTimeSec: 100, rank: 'SILVER' });
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    version: 1, ...progress, highestUnlocked: Math.min(last + 1, 8),
  }));
};
const loadSaved = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!);

let callbacks: Map<number, FrameRequestCallback>;
let time: number;

/** カウントダウンを過ぎて走り出すまで進める */
const playUntilRacing = () => {
  for (let i = 0; i < Math.ceil((RACE_TIMING.COUNTDOWN + 500) / 16); i++) {
    act(() => { jest.advanceTimersByTime(16); });
    act(() => {
      time += 16;
      const due = [...callbacks.values()];
      callbacks.clear();
      due.forEach(callback => callback(time));
    });
  }
};
/** いま走っているコースの名前 */
const racingCourse = () => {
  const points = jest.mocked(movePlayer).mock.lastCall![2];
  return COURSES.find(c => c.points === points)?.name;
};
const openCampaign = () => {
  render(<RacingGame />);
  fireEvent.click(screen.getByText(/CAMPAIGN/));
};
const skipIntro = () => fireEvent.keyDown(window, { key: 'x' });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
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

describe('分岐ルート', () => {
  it.each<[StageId, RegExp, 'a' | 'b', string]>([
    [3, /A ルート/, 'a', '🏙️シティ'],
    [3, /B ルート/, 'b', '🌙ナイト'],
    [5, /B ルート/, 'b', '🏖️ビーチ'],
    [8, /B ルート/, 'b', '🏜️キャニオン'],
  ])('ステージ %s で %s を選ぶと、そのルートのコースを走り、選んだことが残る', (stage, route, side, course) => {
    saveClearedUpTo(7);
    openCampaign();
    fireEvent.click(screen.getByLabelText(label => label.startsWith(`STAGE ${stage} `)));
    expect(screen.getByRole('dialog', { name: 'ルート選択' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(route));
    fireEvent.click(screen.getByText('CONFIRM'));
    skipIntro();
    playUntilRacing();

    expect(racingCourse()).toBe(course);
    expect(loadSaved().records[stage].chosenBranch).toBe(side);
  });

  it('選んだルートは、ステージセレクトに戻ると表示され、次に選ぶ時の初期値になる', () => {
    saveClearedUpTo(3);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...loadSaved(),
      records: { ...loadSaved().records, 3: { rank: 'GOLD', bestTimeSec: 70, chosenBranch: 'b', branchRecords: { b: { bestTimeSec: 70, rank: 'GOLD' } } } },
    }));
    openCampaign();
    const card = screen.getByLabelText(/STAGE 3.*B ルート: 路地裏ショート/);
    expect(card).toHaveTextContent('▶ B 1:10');
    expect(card).toHaveTextContent('A --:--');
    fireEvent.click(card);
    expect(screen.getByLabelText(/B ルート/)).toHaveAttribute('aria-pressed', 'true');
  });

  it('BACK でステージセレクトへ戻れる', () => {
    saveClearedUpTo(3);
    openCampaign();
    fireEvent.click(screen.getByLabelText(/STAGE 3/));
    fireEvent.click(screen.getByText('BACK'));
    expect(screen.getByText('STAGE SELECT')).toBeInTheDocument();
  });

  it('ステージセレクトの Enter が、そのままルートまで決めてしまわない', () => {
    saveClearedUpTo(3);
    openCampaign();
    const card = screen.getByLabelText(/STAGE 3/);
    act(() => card.focus());
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(screen.getByRole('dialog', { name: 'ルート選択' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Enter', repeat: true });
    expect(screen.getByRole('dialog', { name: 'ルート選択' })).toBeInTheDocument();
  });
});

describe('HARD', () => {
  it('全ステージをクリアするまでは選べず、条件を出す', () => {
    saveClearedUpTo(7);
    openCampaign();
    expect(screen.getByText(/全 8 ステージをクリアすると HARD/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /HARD/ }));
    expect(screen.getByRole('status')).toHaveTextContent('HARD LOCKED');
    expect(screen.getByRole('button', { name: 'NORMAL' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('全ステージをクリアすると選べ、持ち時間が 0.9 倍で始まる', () => {
    saveClearedUpTo(8);
    openCampaign();
    fireEvent.click(screen.getByRole('button', { name: 'HARD' }));
    fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
    skipIntro();
    playUntilRacing();
    // 16 秒 × 0.9 = 14.4 秒から始まり、スタート地点のチェックポイントで 2 秒延びる
    expect(screen.getByLabelText('残り時間')).toHaveTextContent('0:16');
    expect(screen.getByLabelText('Stage HUD')).toHaveTextContent('STAGE 1/8 HARD');
  });
});

describe('エンディングと走査線', () => {
  it('OPTIONS の REPLAY ENDING から独白とステージの記録を見て、ステージセレクトへ戻れる', () => {
    saveClearedUpTo(8);
    openCampaign();
    fireEvent.click(screen.getByLabelText('OPTIONS'));
    fireEvent.click(screen.getByLabelText('REPLAY ENDING'));
    const monologue = screen.getByRole('dialog', { name: 'エンディング独白' });
    fireEvent.click(monologue); // タップでも進む
    expect(screen.getByText(/夜明けは、まだ来ない/)).toBeInTheDocument();
    for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByLabelText('ステージ記録')).toHaveTextContent('STAGE 8 OVERDRIVE');
    fireEvent.click(screen.getByText('BACK TO STAGE SELECT'));
    expect(screen.getByText('STAGE SELECT')).toBeInTheDocument();
  });

  it('OPTIONS で CRT 走査線を出したり消したりできる', () => {
    openCampaign();
    expect(screen.queryByTestId('crt-overlay')).toBeNull();
    fireEvent.click(screen.getByLabelText('OPTIONS'));
    fireEvent.click(screen.getByLabelText('CRT 走査線'));
    expect(screen.getByTestId('crt-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('CRT 走査線'));
    expect(screen.queryByTestId('crt-overlay')).toBeNull();
  });
});
