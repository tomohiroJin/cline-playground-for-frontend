/**
 * 種・時刻・操作を固定して通しで遊んだ結果の記録
 *
 * 1フレームごとの状態・音・次の乱数をまとめて比べる。処理の順番が変わると要約の値がずれて失敗する。
 */
jest.mock('../../infrastructure/audio/game-audio', () => ({
  audio: {
    init: jest.fn(),
    play: jest.fn(),
    playMelody: jest.fn(),
    playCombo: jest.fn(),
    startBGM: jest.fn(),
    stopBGM: jest.fn(),
    setSpeedRank: jest.fn(),
    cleanup: jest.fn(),
  },
}));

jest.mock('../../../../shared/storage/score-storage', () => ({
  getHighScore: jest.fn().mockResolvedValue(0),
  saveScore: jest.fn().mockResolvedValue(undefined),
}));

import { createHash } from 'crypto';
import { act, renderHook } from '@testing-library/react';
import { createSeededRandom } from '../../../../tests/seeded-random';
import { saveScore } from '../../../../shared/storage/score-storage';
import { audio } from '../../infrastructure/audio/game-audio';
import { CONFIG } from '../../domain/config';
import { GAME_STATE } from '../../domain/constants';
import { calcFinalScore } from '../../domain/score-breakdown';
import { useGameEngine } from './use-game-engine';

/** そのフレームで押しているキーを決める */
type KeyPlan = (frame: number) => readonly string[];

interface PlayOptions {
  readonly seed: number;
  readonly plan: KeyPlan;
  readonly maxFrames: number;
  readonly godMode?: boolean;
  readonly reducedMotion?: boolean;
}

const mockMatchMedia = (matches: boolean): void => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }),
  });
};

const pressKey = (type: 'keydown' | 'keyup', code: string, key = code): void => {
  window.dispatchEvent(new KeyboardEvent(type, { code, key }));
};

/** 音の呼び出しを、鳴らした順番に並べて取り出す */
const audioLog = (): string[] =>
  Object.entries(audio)
    .flatMap(([name, method]) => {
      const { calls, invocationCallOrder } = (method as unknown as jest.Mock).mock;
      return calls.map((args, i) => ({ order: invocationCallOrder[i], text: [name, ...args].join(':') }));
    })
    .sort((a, b) => a.order - b.order)
    .map(({ text }) => text);

const countBy = (values: readonly string[]): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
};

/** 通しで遊び、毎フレームの状態の要約と、最後の結果を返す */
const playThrough = async ({ seed, plan, maxFrames, godMode, reducedMotion }: PlayOptions) => {
  mockMatchMedia(reducedMotion ?? false);
  const random = createSeededRandom(seed);
  jest.spyOn(Math, 'random').mockImplementation(random);
  const scores: number[] = [];
  const onScoreChange = (score: number) => scores.push(score);
  const { result, unmount } = renderHook(() => useGameEngine(onScoreChange));
  await act(async () => {
    await Promise.resolve();
  });

  const digest = createHash('sha256');
  const checkpoints: string[] = [];
  let step = 0;
  const record = () => {
    const { frameRef, touchKeys, ramps, buildings, ...view } = result.current;
    // 戻り値のキーの並び順には左右されないように、名前順にそろえる
    const entries = Object.entries({ ...view, frame: frameRef.current, touch: touchKeys.current });
    digest.update(JSON.stringify(entries.sort(([a], [b]) => (a < b ? -1 : 1))));
    if (step % 60 === 0) {
      // コースと建物は大きいので、区切りのときだけ含める
      digest.update(JSON.stringify({ ramps, buildings }));
      checkpoints.push(
        `${step} ${view.gameState} 坂${view.player.ramp} 得点${view.score} 速さ${view.speed.toFixed(3)} ${digest.copy().digest('hex').slice(0, 12)}`
      );
    }
    step += 1;
  };

  if (godMode) {
    for (const key of 'jinjinjin') act(() => pressKey('keydown', `Key${key.toUpperCase()}`, key));
  }
  act(() => pressKey('keydown', 'Space'));
  record();
  for (let i = 0; i < 3; i++) {
    act(() => {
      jest.advanceTimersByTime(CONFIG.animation.countdownInterval);
    });
    record();
  }

  let held: readonly string[] = [];
  for (let frame = 0; frame < maxFrames; frame++) {
    const wanted = result.current.gameState === GAME_STATE.PLAY ? plan(frame) : [];
    const before = held;
    act(() => {
      before.filter(code => !wanted.includes(code)).forEach(code => pressKey('keyup', code));
      wanted.filter(code => !before.includes(code)).forEach(code => pressKey('keydown', code));
      jest.advanceTimersByTime(17);
    });
    held = wanted;
    record();
    if (result.current.gameState === GAME_STATE.OVER) break;
    if (result.current.gameState === GAME_STATE.CLEAR && result.current.clearAnim.phase === 2) break;
  }
  // 結果画面で遅れて鳴るメロディまで進め、タイトルへ戻る
  act(() => {
    jest.advanceTimersByTime(CONFIG.animation.gameOverScreenDelay);
  });
  record();
  // 終わったあとの内訳の合計は、最終スコアと一致する
  if (result.current.gameState !== GAME_STATE.PLAY) {
    expect(calcFinalScore(result.current.points)).toBe(result.current.score);
  }
  const { gameState, score, hiScore, isNewHighScore, death, nearMissCount, speedBonus, player } = result.current;
  act(() => pressKey('keydown', 'Escape'));
  act(() => {
    jest.advanceTimersByTime(CONFIG.animation.titleMelodyDelay);
  });
  record();
  unmount();

  const sounds = audioLog();
  return {
    steps: step,
    checkpoints,
    last: { gameState, score, hiScore, isNewHighScore, death: death ?? null, nearMissCount, speedBonus, ramp: player.ramp },
    titleState: result.current.gameState,
    soundCounts: countBy(sounds),
    soundOrder: createHash('sha256').update(sounds.join('\n')).digest('hex').slice(0, 12),
    notifiedScores: createHash('sha256').update(scores.join(',')).digest('hex').slice(0, 12),
    saved: (saveScore as jest.Mock).mock.calls,
    next: random(),
  };
};

/** 加速の割合と、跳ぶ間隔を決めた操作。左右も周期で切り替える */
const plan =
  (accelRatio: number, jumpEvery: number): KeyPlan =>
  frame => {
    const keys: string[] = [];
    if (frame % 100 < accelRatio * 100) keys.push('KeyZ');
    if (jumpEvery > 0 && frame % jumpEvery < 3) keys.push('KeyX');
    if (frame % 37 < 9) keys.push('ArrowLeft');
    if (frame % 41 < 8) keys.push('ArrowRight');
    return keys;
  };

describe('通しで遊んだ結果の記録', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-25T00:00:00Z') });
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it.each([
    { name: '全力で加速して跳び続ける', seed: 1, plan: plan(1, 24), maxFrames: 1500 },
    { name: '中くらいの速さで進む', seed: 2, plan: plan(0.18, 30), maxFrames: 1500 },
    { name: '加速せずに進む', seed: 3, plan: plan(0, 40), maxFrames: 1500 },
    { name: '跳ばずに進む', seed: 4, plan: plan(0.3, 0), maxFrames: 1500 },
    { name: '動きを減らす設定で進む', seed: 5, plan: plan(0.5, 26), maxFrames: 1500, reducedMotion: true },
    { name: '無敵で全力でゴールまで進む', seed: 6, plan: plan(1, 24), maxFrames: 6000, godMode: true },
    { name: '無敵で中くらいの速さで進む', seed: 7, plan: plan(0.18, 50), maxFrames: 1500, godMode: true },
    { name: '無敵で動きを減らして進む', seed: 8, plan: plan(0.6, 35), maxFrames: 1500, godMode: true, reducedMotion: true },
  ])('$name', async ({ name: _name, ...options }) => {
    expect(await playThrough(options)).toMatchSnapshot();
  }, 60000);
});
