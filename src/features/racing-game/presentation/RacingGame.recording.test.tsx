/**
 * 自由対戦の動きが変わらないことのテスト
 *
 * 乱数の種と時刻を固定し、メニューから結果の画面まで通して遊ばせる。
 * Canvas への描画・音・記録の保存を、呼ばれた順に全部つないだ値（digest）が
 * 1つでも変わると落ちる。どこで変わったかを追えるよう、途中の様子も残す。
 */
import React from 'react';
import { createHash, type Hash } from 'crypto';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RacingGame from './RacingGame';
import { drawHUD } from '../infrastructure/renderer/hud-drawing';
import { soundEngine } from '../infrastructure/audio/sound-engine';
import { saveScore } from '../../../shared/storage/score-storage';
import { COURSES } from '../domain/track/course';
import type { Player } from '../domain/player/types';
import { normalizeAngle } from '../domain/shared/math-utils';
import { createSeededRandom } from '../../../tests/seeded-random';

jest.mock('../infrastructure/renderer/hud-drawing', () => {
  const actual = jest.requireActual('../infrastructure/renderer/hud-drawing');
  return { ...actual, drawHUD: jest.fn(actual.drawHUD) };
});
jest.mock('../../../shared/storage/score-storage', () => ({
  saveScore: jest.fn(() => Promise.resolve()),
  getHighScore: jest.fn(() => Promise.resolve(0)),
}));

const FRAME_MS = 16;
/** 途中の様子を残す間隔（フレーム） */
const SAMPLE_EVERY = 120;
/** 時刻や秒数のように毎フレーム変わる文字と、いつも出ている文字は、出来事に数えない */
const isEventText = (text: string) => !/\d:\d\d|残り|LAP \d\/|🚩/u.test(text) && !['P1', 'P2', 'CPU'].includes(text);

let digest: Hash;
let frame: number;
let events: string[];
let texts: Set<string>;
let previousTexts: Set<string>;

/** 出来事を残す。同じことが続く間は最初の1回だけ残す（回数の違いは digest で分かる） */
const addEvent = (label: string) => {
  if (events.at(-1)?.replace(/^\d+ /, '') !== label) events.push(`${frame} ${label}`);
};

const record = (name: string, args: readonly unknown[]) => { digest.update(`${name}${JSON.stringify(args)}\n`); };

/** 呼び出しと値の設定を、起きた順に記録する Canvas */
const createRecordingContext = () => new Proxy({}, {
  get: (_, name) => (...args: unknown[]) => {
    record(String(name), args);
    if (name === 'fillText') texts.add(String(args[0]));
    if (name === 'measureText') return { width: String(args[0]).length * 14 };
    if (name === 'createRadialGradient') return { addColorStop: (...stop: unknown[]) => record('addColorStop', stop) };
    return undefined;
  },
  set: (_, name, value) => {
    record(`${String(name)}=`, [value]);
    return true;
  },
});

const latestPlayers = (): readonly Player[] | undefined => jest.mocked(drawHUD).mock.lastCall?.[1];

/** 押しているキーを、指定した集まりにそろえる */
let held: string[] = [];
const holdKeys = (next: string[]) => {
  held.filter(k => !next.includes(k)).forEach(key => fireEvent.keyUp(window, { key, code: key }));
  next.filter(k => !held.includes(k)).forEach(key => fireEvent.keyDown(window, { key, code: key }));
  held = next;
};

/** 次の曲がり角へ向かうキー。大きく曲がる時はドリフトする */
const steer = (p: Player, course: number, left: string, right: string, drift: string): string[] => {
  const pts = COURSES[course].points;
  const next = pts[(p.lastSeg + 1) % pts.length];
  const diff = normalizeAngle(Math.atan2(next.y - p.y, next.x - p.x) - p.angle);
  if (Math.abs(diff) < 0.03) return [];
  const turn = diff > 0 ? right : left;
  return Math.abs(diff) > 0.6 ? [turn, drift] : [turn];
};

const step = () => {
  frame++;
  previousTexts = texts;
  texts = new Set();
  act(() => { jest.advanceTimersByTime(FRAME_MS); });
  texts.forEach(text => {
    if (!previousTexts.has(text) && isEventText(text)) addEvent(`「${text}」`);
  });
};

/** 指定したフレーム数だけ進め、途中の車の様子を返す。done が真になったら止める */
const run = (frames: number, control: () => void = () => {}, done: () => boolean = () => false): string[] => {
  const samples: string[] = [];
  for (let i = 0; i < frames && !done(); i++) {
    control();
    step();
    if (frame % SAMPLE_EVERY === 0) {
      samples.push(`${frame} ${(latestPlayers() ?? []).map(p =>
        `${p.name}(${p.x.toFixed(2)}, ${p.y.toFixed(2)}) ${p.lap}周目 進み${p.progress} HEAT${p.heat.gauge.toFixed(3)} カード${JSON.stringify(p.activeCards)}`,
      ).join(' / ')}`);
    }
  }
  return samples;
};

const start = (...labels: string[]) => {
  render(<RacingGame />);
  labels.forEach(label => fireEvent.click(screen.getByText(label)));
  fireEvent.click(screen.getByText('🏁 スタート!'));
};
const isResult = () => screen.queryByText(/FINISH!|の勝ち/) !== null;
const isDraft = () => [...texts].some(text => text.startsWith('残り'));
const press = (key: string) => { fireEvent.keyDown(window, { key, code: key }); step(); fireEvent.keyUp(window, { key, code: key }); };

describe('自由対戦の動きの記録', () => {
  let displayWidth: number;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2025-01-01T00:00:00Z') });
    jest.clearAllMocks();
    digest = createHash('sha256');
    frame = 0;
    events = [];
    texts = new Set();
    held = [];
    displayWidth = 900;
    jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(20251225));
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(createRecordingContext() as ReturnType<HTMLCanvasElement['getContext']>);
    jest.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, 0, displayWidth, displayWidth * 700 / 900));
    (Object.keys(soundEngine) as (keyof typeof soundEngine)[]).forEach(name => {
      jest.spyOn(soundEngine, name).mockImplementation((...args: unknown[]) => {
        record(`音:${name}`, args);
        if (name !== 'updateEngine') addEvent(`音:${name}${args.length > 0 ? `(${args.join()})` : ''}`);
        return false;
      });
    });
    jest.mocked(saveScore).mockImplementation((...args) => {
      record('保存', args);
      addEvent(`保存 ${args.join()}`);
      return Promise.resolve();
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
    jest.useRealTimers();
  });

  const result = (samples: string[]) => ({
    frames: frame, samples, events, digest: digest.digest('hex'), screen: document.body.textContent,
  });

  it('CPU 対戦を、カードを選びながら最後まで走る', () => {
    start('🤖CPU');
    const samples = run(400, () => {
      const p1 = latestPlayers()?.[0];
      if (p1) holdKeys(steer(p1, 0, 'a', 'd', ' '));
    });
    press('p');
    samples.push(...run(60));
    press('p');
    let draftFrames = 0;
    samples.push(...run(9000, () => {
      if (isDraft()) {
        // 右へ1枚動かしてから決める
        draftFrames++;
        holdKeys(draftFrames === 70 ? ['d'] : draftFrames === 80 ? ['Enter'] : []);
        return;
      }
      draftFrames = 0;
      holdKeys(steer(latestPlayers()![0], 0, 'a', 'd', ' '));
    }, isResult));
    holdKeys([]);
    samples.push(...run(60));
    expect(isResult()).toBe(true);
    expect(result(samples)).toMatchSnapshot();
  });

  it('スマートフォンの幅の2人対戦で、時間切れとタップでカードが決まる', () => {
    displayWidth = 309;
    start('👫2人', '🏙️シティ');
    const canvas = screen.getByRole('img', { name: 'レーシングゲーム画面' });
    let draftFrames = 0;
    const samples = run(6000, () => {
      const players = latestPlayers();
      if (!players) return;
      if (isDraft()) {
        draftFrames++;
        holdKeys([]);
        // 1回目は時間切れまで待ち、2回目からは2枚目をタップする
        if (draftFrames > 1000 && draftFrames % 100 === 0) {
          fireEvent(canvas, new MouseEvent('pointerdown', { clientX: 450 * 309 / 900, clientY: 390 * 309 / 900 }));
        }
        return;
      }
      holdKeys([
        ...steer(players[0], 1, 'a', 'd', 'ShiftLeft'),
        ...steer(players[1], 1, 'ArrowLeft', 'ArrowRight', 'ShiftRight'),
      ]);
    }, isResult);
    expect(result(samples)).toMatchSnapshot();
  });

  it('ソロで1周する', () => {
    start('🏃ソロ', '1周', '🚀はやい');
    const samples = run(4000, () => {
      const p1 = latestPlayers()?.[0];
      if (p1) holdKeys(steer(p1, 0, 'ArrowLeft', 'ArrowRight', ' '));
    }, isResult);
    expect(isResult()).toBe(true);
    expect(result(samples)).toMatchSnapshot();
  });

  it('放っておくとデモ走行が始まり、時間が来るとメニューへ戻る', () => {
    render(<RacingGame />);
    const samples = run(1800);
    expect(result(samples)).toMatchSnapshot();
  });
});
