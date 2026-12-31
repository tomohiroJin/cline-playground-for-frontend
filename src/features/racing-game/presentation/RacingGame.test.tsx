// 自由対戦の画面とゲームループのテスト（描画は記録用の関数に差し替える）

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RacingGame from './RacingGame';
import { drawDraftUI } from '../infrastructure/renderer/draft-drawing';
import { getDraftCardPosition, selectDraftLayout } from '../infrastructure/renderer/draft-layout';
import { drawCountdown, drawHUD } from '../infrastructure/renderer/hud-drawing';
import { getHighScore } from '../../../shared/storage/score-storage';
import { soundEngine } from '../infrastructure/audio/sound-engine';
import { movePlayer } from '../domain/player/player';
import type { Player } from '../domain/player/types';
import type { TrackInfo } from '../domain/track/types';
import { createInitialProgress } from '../domain/race/campaign-progress';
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
const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
/** 途中の再描画や effect も実際と同じ順に動くよう、小刻みに進める */
const advanceInSteps = (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 100) advance(100);
};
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
  let fillText: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.mocked(movePlayer).mockImplementation(actualMovePlayer);
    fillText = jest.fn();
    const context = { save: jest.fn(), restore: jest.fn(), translate: jest.fn(), fillText, clearRect: jest.fn() };
    getContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(context as unknown as ReturnType<HTMLCanvasElement['getContext']>);
  });

  afterEach(() => {
    getContext.mockRestore();
    localStorage.clear();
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
    startRace('👫2人');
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

  it('開いて1回押すと CPU 戦が始まる', () => {
    startRace();
    advance(RACE_TIMING.COUNTDOWN + 200);
    expect(jest.mocked(drawHUD).mock.lastCall![1].map(p => p.name)).toEqual(['P1', 'CPU']);
  });

  it('2人対戦は、「2人」を選んでスタートを押すだけで始まる', () => {
    startRace('👫2人');
    advance(RACE_TIMING.COUNTDOWN + 200);
    expect(jest.mocked(drawHUD).mock.lastCall![1].map(p => [p.name, p.isCpu])).toEqual([['P1', false], ['P2', false]]);
  });

  it('「LAP 2」は、カードを選んでいる間は出さず、選び終えてから出す', () => {
    const texts = () => fillText.mock.calls.map(([text]) => text);
    startRace();
    advance(RACE_TIMING.COUNTDOWN + 2000);
    completeLap('P1');
    advance(1000);
    expect(drawDraftUI).toHaveBeenCalled();
    expect(texts()).not.toContain('LAP 2');

    fireEvent.keyDown(window, { key: 'Enter' });
    advance(1000);
    fireEvent.keyUp(window, { key: 'Enter' });
    expect(texts()).toContain('LAP 2');
  });

  it('「もういちど」は同じ設定ですぐカウントダウンを始め、「設定へ戻る」はメニューを開く', () => {
    render(<RacingGame />);
    fireEvent.click(screen.getByText('🏃ソロ'));
    fireEvent.click(screen.getByText('1周'));
    fireEvent.click(screen.getByText('🏁 スタート!'));
    advance(RACE_TIMING.COUNTDOWN + 200);
    completeLap('P1');
    expect(screen.getByText(/FINISH!/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('🔄 もういちど'));
    advance(100);
    expect(screen.queryByText(/FINISH!/)).not.toBeInTheDocument();
    expect(screen.queryByText('🏁 スタート!')).not.toBeInTheDocument();
    expect(countdownElapsed()).toBeLessThan(200);
    advance(RACE_TIMING.COUNTDOWN);
    expect(jest.mocked(drawHUD).mock.lastCall!.slice(3, 4)).toEqual([1]);
    completeLap('P1');
    fireEvent.click(screen.getByText('⚙️ 設定へ戻る'));
    expect(screen.getByText('🏁 スタート!')).toBeInTheDocument();
  });

  it('キャンペーンの SPEED は、車の速さに合わせて変わる', () => {
    render(<RacingGame />);
    fireEvent.click(screen.getByText(/CAMPAIGN/));
    fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
    pressKey('x');
    advanceInSteps(RACE_TIMING.COUNTDOWN + 500);
    const speed = () => Number(screen.getByLabelText('Stage HUD').textContent!.match(/SPEED (\d+)/)![1]);
    expect(speed()).toBe(192);
    // 壁に当たって速さが半分になったことにする
    jest.mocked(movePlayer).mockImplementation((p, ...rest) => {
      const result = actualMovePlayer(p, ...rest);
      return { ...result, player: { ...result.player, speed: 0.5 } };
    });
    advanceInSteps(1500);
    expect(speed()).toBe(96);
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

  it('ベストタイムは速さごとに出し、以前の記録は区別して残す', async () => {
    const saved: Record<string, number> = { 'c0-l3-s1': 50_000, 'c0-l3-s2': 30_000, 'c0-l3': 40_000 };
    jest.mocked(getHighScore).mockImplementation((_game, key = '') => Promise.resolve(saved[key] ?? 0));
    render(<RacingGame />);
    await act(async () => {});
    expect(screen.getByText('Best（🚗ふつう）: 0:50.0')).toBeInTheDocument();
    expect(screen.getByText('以前の記録（速さの区別なし）: 0:40.0')).toBeInTheDocument();

    fireEvent.click(screen.getByText('🚀はやい'));
    await act(async () => {});
    expect(screen.getByText('Best（🚀はやい）: 0:30.0')).toBeInTheDocument();

    // 以前の記録が無い周回数では、その行を出さない
    fireEvent.click(screen.getByText('5周'));
    await act(async () => {});
    expect(screen.getByText('Best（🚀はやい）: --:--.-')).toBeInTheDocument();
    expect(screen.queryByText(/以前の記録/)).not.toBeInTheDocument();
    jest.mocked(getHighScore).mockResolvedValue(0);
  });

  it('自由対戦で、タッチのボタンだけでドリフトし、離すと加速する', () => {
    startRace('🏃ソロ');
    advance(RACE_TIMING.COUNTDOWN + 200);
    const car = () => jest.mocked(movePlayer).mock.lastCall![0];

    const drift = screen.getByRole('button', { name: 'DRIFT' });
    fireEvent.touchStart(screen.getByRole('button', { name: '▶' }));
    fireEvent.touchStart(drift);
    advance(200);
    expect(car().drift.active).toBe(true);
    fireEvent.touchEnd(drift);
    advance(50);
    expect(car().drift.active).toBe(false);
    expect(car().drift.boostRemaining).toBeGreaterThan(0);
  });

  it('自由対戦のポーズボタンは、遊んでいる間だけ出て、押すと止まる', () => {
    render(<RacingGame />);
    expect(screen.queryByRole('button', { name: 'ポーズ' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('🏁 スタート!'));
    fireEvent.click(screen.getByRole('button', { name: 'ポーズ' }));
    expect(screen.getByText('PAUSED')).toBeInTheDocument();
    const before = countdownElapsed();
    advance(10000);
    expect(countdownElapsed()).toBeLessThan(before + 100);
    fireEvent.click(screen.getByText('Resume'));
    advance(RACE_TIMING.COUNTDOWN + 200);
    expect(drawHUD).toHaveBeenCalled();
  });

  describe('キャンペーンのポーズ', () => {
    const PAUSE = { name: 'ポーズ' };
    const startStage = () => {
      render(<RacingGame />);
      fireEvent.click(screen.getByText(/CAMPAIGN/));
      fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
      pressKey('x');
      advanceInSteps(RACE_TIMING.COUNTDOWN + 500);
    };
    const remaining = () => screen.getByLabelText('残り時間').textContent;

    it('ボタンで止まり、RESUME で続きから走る', () => {
      startStage();
      fireEvent.click(screen.getByRole('button', PAUSE));
      advance(100);
      expect(screen.getByRole('dialog', PAUSE)).toBeInTheDocument();
      const before = remaining();
      jest.mocked(movePlayer).mockClear();
      advanceInSteps(10000);
      expect(remaining()).toBe(before);
      expect(movePlayer).not.toHaveBeenCalled();

      fireEvent.click(screen.getByText('RESUME'));
      advance(100);
      expect(screen.queryByRole('dialog', PAUSE)).not.toBeInTheDocument();
      expect(movePlayer).toHaveBeenCalled();
    });

    it('P で止めて再開でき、ポーズ中の ESC でステージセレクトへ戻る', () => {
      startStage();
      pressKey('p');
      advance(100);
      expect(screen.getByRole('dialog', PAUSE)).toBeInTheDocument();
      pressKey('p');
      advance(100);
      expect(screen.queryByRole('dialog', PAUSE)).not.toBeInTheDocument();

      pressKey('Escape');
      advance(100);
      expect(screen.getByRole('dialog', PAUSE)).toBeInTheDocument();
      pressKey('Escape');
      expect(screen.getByText('STAGE SELECT')).toBeInTheDocument();

      // 次に始めたステージは、止まっていない
      fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
      pressKey('x');
      advanceInSteps(500);
      expect(screen.queryByRole('dialog', PAUSE)).not.toBeInTheDocument();
    });
  });

  it('ボタンを押したままステージが終わっても、次のステージで曲がり続けない', () => {
    render(<RacingGame />);
    fireEvent.click(screen.getByText(/CAMPAIGN/));
    const start = () => {
      fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
      pressKey('x');
      advanceInSteps(RACE_TIMING.COUNTDOWN + 200);
    };
    start();
    fireEvent.touchStart(screen.getByRole('button', { name: '◀' }));
    pressKey('Escape');
    advance(100);
    pressKey('Escape'); // 指を離す前に、ボタンごと画面が変わる
    start();
    const angle = () => jest.mocked(movePlayer).mock.lastCall![0].angle;
    const before = angle();
    advance(100);
    expect(angle()).toBe(before);
  });

  describe('キャンペーンのステージ紹介', () => {
    const INTRO = { name: 'ステージ intro' };
    const openStage = () => {
      render(<RacingGame />);
      fireEvent.click(screen.getByText(/CAMPAIGN/));
      fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
    };

    it('紹介が出ている間は、カウントダウンもレースも始まらない', () => {
      openStage();
      jest.mocked(drawCountdown).mockClear();
      jest.mocked(movePlayer).mockClear();
      advanceInSteps(3500);

      expect(screen.getByRole('dialog', INTRO)).toBeInTheDocument();
      expect(drawCountdown).not.toHaveBeenCalled();
      expect(movePlayer).not.toHaveBeenCalled();
    });

    it('何もしなくても4秒で閉じ、カウントダウンが最初から始まる', () => {
      openStage();
      advanceInSteps(4100);

      expect(screen.queryByRole('dialog', INTRO)).not.toBeInTheDocument();
      expect(drawCountdown).toHaveBeenCalled();
      expect(countdownElapsed()).toBeLessThan(300);
    });

    it('一度クリアしたステージの紹介は、1.5秒で閉じる', () => {
      const initial = createInitialProgress();
      const progress = { ...initial, version: 1, records: { ...initial.records, 1: { bestTimeSec: 40, rank: 'GOLD' } } };
      localStorage.setItem('racing-campaign-progress-v1', JSON.stringify(progress));
      openStage();
      advanceInSteps(1600);
      expect(screen.queryByRole('dialog', INTRO)).not.toBeInTheDocument();
    });
  });

  it('キャンペーンで時間切れになると、エンジン音が止まる', () => {
    const start = jest.spyOn(soundEngine, 'startEngine');
    const stop = jest.spyOn(soundEngine, 'stopEngine');
    render(<RacingGame />);
    fireEvent.click(screen.getByText(/CAMPAIGN/));
    fireEvent.click(screen.getByLabelText(/STAGE 1 FOREST/));
    pressKey('x');
    // 車を動かさず、チェックポイントの時間延長を受けないまま時間切れにする
    jest.mocked(movePlayer).mockImplementation((p, ...rest) => ({ ...actualMovePlayer(p, ...rest), player: p }));
    advanceInSteps(RACE_TIMING.COUNTDOWN + 1000);
    expect(start).toHaveBeenCalled();
    stop.mockClear();

    for (let sec = 0; sec < 180 && !screen.queryByText(/RETRY/); sec++) advanceInSteps(1000);
    expect(screen.getByText(/RETRY/)).toBeInTheDocument();
    expect(stop).toHaveBeenCalled();
    expect(stop.mock.invocationCallOrder.at(-1)).toBeGreaterThan(start.mock.invocationCallOrder.at(-1)!);
  });

  describe('メニューなどでのキー操作', () => {
    /** Space を押し、ボタンの操作やスクロールが止められたか */
    const isSpaceBlocked = (target: Element) => !fireEvent.keyDown(target, { key: ' ' });

    it('Space で、開始前・ポーズ中のボタンを押せる。レース中は押せない', () => {
      render(<RacingGame />);
      expect(isSpaceBlocked(screen.getByText('🏁 スタート!'))).toBe(false);
      fireEvent.click(screen.getByText('🏁 スタート!'));
      expect(isSpaceBlocked(document.body)).toBe(true);
      pressKey('p');
      expect(isSpaceBlocked(screen.getByText('Resume'))).toBe(false);
      fireEvent.click(screen.getByText('Resume'));
      expect(isSpaceBlocked(document.body)).toBe(true);
    });

    it('キャンペーンのステージ選択で、Space と Enter がフォーカス中の「BACK TO MENU」に効く', () => {
      render(<RacingGame />);
      fireEvent.click(screen.getByText(/CAMPAIGN/));
      const back = screen.getByText('BACK TO MENU');
      expect(isSpaceBlocked(back)).toBe(false);
      expect(fireEvent.keyDown(back, { key: 'Enter' })).toBe(true);
      expect(back).toBeInTheDocument(); // ステージは始まらない
    });
  });

  describe('カードのタップ', () => {
    /** 画面に出ている Canvas の幅（既定は PC の 900 より縮んだ 720） */
    const showCanvasAt = (displayWidth: number) => {
      const canvas = screen.getByRole('img', { name: 'レーシングゲーム画面' });
      jest.spyOn(canvas, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(10, 20, displayWidth, displayWidth * 700 / 900));
      return canvas;
    };
    /** 描画の座標 (x, y) をタップする */
    const tapCanvas = (x: number, y: number, displayWidth = 720) => {
      const canvas = showCanvasAt(displayWidth);
      const scale = displayWidth / 900;
      // jsdom に PointerEvent が無いので、座標を持てる MouseEvent で代える
      fireEvent(canvas, new MouseEvent('pointerdown', { clientX: 10 + x * scale, clientY: 20 + y * scale }));
    };
    /** 最後に描いたカード選択の、選択位置と決定済みか */
    const selection = () => {
      const call = jest.mocked(drawDraftUI).mock.lastCall!;
      return { index: call[2], confirmed: call[7] };
    };
    const startDraft = () => {
      startRace();
      advance(RACE_TIMING.COUNTDOWN + 200);
      completeLap('P1');
      advance(1000);
    };

    it('タップしたカードに決まり、レースへ戻る', () => {
      // 効果が抽選になるワイルドカードを引かないよう、乱数を固定する
      const random = jest.spyOn(Math, 'random').mockReturnValue(0.9);
      startDraft();
      const hand = jest.mocked(drawDraftUI).mock.lastCall![1];
      tapCanvas(660, 345); // 3枚目
      advance(50);
      expect(selection()).toEqual({ index: 2, confirmed: true });

      advance(1000);
      random.mockRestore();
      const p1 = jest.mocked(drawHUD).mock.lastCall![1][0];
      expect(p1.activeCards).toEqual([hand[2].effect]);
      jest.mocked(drawDraftUI).mockClear();
      advance(500);
      expect(drawDraftUI).not.toHaveBeenCalled();
    });

    it.each([
      ['縦持ち', 309],
      ['横持ち', 601],
    ])('%sのスマートフォンでも、描いた位置のカードをタップすると決まる', (_, displayWidth) => {
      startDraft();
      showCanvasAt(displayWidth);
      advance(50);
      const layout = jest.mocked(drawDraftUI).mock.lastCall![9]!;
      expect(layout).toBe(selectDraftLayout(displayWidth));

      const { x, y } = getDraftCardPosition(layout, 2, 3);
      tapCanvas(x + layout.width / 2, y + layout.height / 2, displayWidth);
      advance(50);
      expect(selection()).toEqual({ index: 2, confirmed: true });
    });

    it('カードを縦に積む幅では、選んでいる間だけ HUD を重ねない', () => {
      startDraft();
      showCanvasAt(309);
      jest.mocked(drawHUD).mockClear();
      advance(100);
      expect(drawHUD).not.toHaveBeenCalled();

      tapCanvas(450, 390, 309); // 2枚目
      advance(1000);
      expect(drawHUD).toHaveBeenCalled();
    });

    it('カードの外と、ポーズ中のタップでは決まらない', () => {
      startDraft();
      tapCanvas(345, 345); // 1枚目と2枚目のすき間
      tapCanvas(450, 600); // カードの下
      advance(50);
      expect(selection()).toEqual({ index: 1, confirmed: false }); // 最初は真ん中

      pressKey('p');
      tapCanvas(660, 345);
      pressKey('p');
      advance(50);
      expect(selection()).toEqual({ index: 1, confirmed: false });
    });
  });

  it('カードを選んでいる時間は、相手のラップタイムに入らない', () => {
    startRace('👫2人');
    advance(RACE_TIMING.COUNTDOWN + 200);
    completeLap('P2');
    advance(10000); // P2 が10秒迷う
    fireEvent.keyDown(window, { key: 'Enter' });
    advance(1000);
    fireEvent.keyUp(window, { key: 'Enter' });
    completeLap('P1');

    const p1 = jest.mocked(drawHUD).mock.lastCall![1][0];
    expect(p1.lapTimes).toHaveLength(1);
    expect(p1.lapTimes[0]).toBeLessThan(2000);
  });
});
