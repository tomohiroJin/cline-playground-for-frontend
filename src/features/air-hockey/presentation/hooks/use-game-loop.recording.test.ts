/**
 * 試合の動きの記録
 *
 * 乱数の種と時刻を固定して試合を進め、毎フレームの状態・音・描画の呼び出し順を記録する。
 * 処理の順番や乱数を引く回数が変わると、要約の値（digest）がずれて失敗する。
 * 遊びを意図して変えたときだけ、スナップショットを更新する。
 */
import { createHash } from 'node:crypto';
import { renderHook } from '@testing-library/react';
import { createSeededRandom } from '../../../../tests/seeded-random';
import { useGameLoop, type GameLoopConfig, type GameLoopRefs } from './use-game-loop';
import { FIELDS } from '../../domain/config';
import { CONSTANTS } from '../../domain/constants';
import { FREE_BATTLE_CHARACTERS, PLAYER_CHARACTER } from '../../domain/characters';
import type { ChallengeModifierName } from '../../domain/daily-challenge';
import { entityFactory } from '../../domain/entities';
import { createKeyboardState } from '../../domain/keyboard';
import { createMatchRules } from '../../domain/match-rules';
import { createMultiTouchState } from '../../domain/multi-touch';
import { getStoryStageBalance } from '../../domain/story-balance';
import type { GameMode, GamePhase, GameState, SoundSystem } from '../../domain/types';

/** 起きたことを順番に受け取る */
let record: (name: string, args: unknown[]) => void = () => {};

jest.mock('../renderer/renderer', () => ({
  renderer: new Proxy({}, {
    // 最初の引数（Canvas のコンテキスト）は記録しない
    get: (_target, name) => (_ctx: unknown, ...args: unknown[]) => record(`draw:${String(name)}`, args),
  }),
}));

const FRAME_MS = 16;
const SUMMARY_INTERVAL = 100;
const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;
const fieldOf = (id: string) => FIELDS.find(f => f.id === id)!;

/** 毎フレームの入力や出来事 */
type Script = (frame: number, game: GameState, refs: GameLoopRefs) => void;

type Scenario = {
  seed: number;
  frames: number;
  fieldId?: string;
  gameMode: GameMode;
  stageId?: string;
  modifiers?: ChallengeModifierName[];
  config?: Partial<GameLoopConfig>;
  showHelp?: boolean;
  /** Canvas のコンテキスト（計測の表示だけが直接描く） */
  context?: object;
  script: Script;
};

const createSound = (): SoundSystem => new Proxy({} as SoundSystem, {
  get: (_target, name) => (...args: unknown[]) => record(`sound:${String(name)}`, args),
});

/** 試合を最初（カウントダウン）から進めて、記録を返す */
const play = ({ seed, frames, fieldId = 'classic', gameMode, stageId, modifiers = [], config, showHelp = false, context = {}, script }: Scenario) => {
  const { field, constants } = createMatchRules({
    field: fieldOf(fieldId), gameMode, stageId, modifiers: modifiers.map(name => ({ name, description: '' })),
  });
  const seeded = createSeededRandom(seed);
  let randomCalls = 0;
  jest.spyOn(Math, 'random').mockImplementation(() => {
    randomCalls++;
    return seeded();
  });

  const digest = createHash('sha256');
  const events: string[] = [];
  const counts: Record<string, number> = {};
  let frame = 0;
  record = (name, allArgs) => {
    const args = allArgs.flatMap(arg => {
      // 毎回同じ大きな値は、名前に置き換えて軽くする
      if (arg === constants) return ['constants'];
      if (arg === field) return ['field'];
      // ゴールの幅は関数で渡る。点差で狭くなっているときだけ、幅を残す
      if (typeof arg !== 'function') return [arg];
      const goalSizes = [arg('player'), arg('cpu')];
      return goalSizes.every(size => size === field.goalSize) ? [] : [goalSizes];
    });
    digest.update(name + JSON.stringify(args));
    counts[name] = (counts[name] ?? 0) + 1;
    // 打撃と壁の音・振動は数が多いので、文字では残さない（順番は digest が見る）
    if (!/^draw:|:hit$|:wall$|^vibrate$/.test(name)) events.push(`${frame} ${name} ${JSON.stringify(args)}`);
  };

  const game = entityFactory.createGameState(Math.random, Date.now(), constants, field, gameMode === '2v2-local');
  const canvas = document.createElement('canvas');
  jest.spyOn(canvas, 'getContext').mockReturnValue(context as unknown as null);
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => record('vibrate', [ms]) });

  const refs: GameLoopRefs = {
    gameRef: { current: game },
    canvasRef: { current: canvas },
    lastInputRef: { current: 0 },
    scoreRef: { current: { p: 0, c: 0 } },
    phaseRef: { current: 'countdown' as GamePhase },
    countdownStartRef: { current: Date.now() },
    shakeRef: { current: null },
    statsRef: { current: entityFactory.createMatchStats() },
    matchStartRef: { current: Date.now() },
    keysRef: { current: createKeyboardState() },
    player2KeysRef: { current: createKeyboardState() },
    multiTouchRef: { current: createMultiTouchState() },
    playerTargetRef: { current: null },
    gamepadToastRef: { current: undefined },
  };

  let nextFrame: FrameRequestCallback | undefined;
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { nextFrame = cb; return 1; });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

  const sound = createSound();
  const loopConfig: GameLoopConfig = {
    difficulty: 'normal', field, constants, winScore: 3, getSound: () => sound, bgmEnabled: true, gameMode,
    playerReaction: PLAYER_CHARACTER.reactions, cpuReaction: FREE_BATTLE_CHARACTERS.hard.reactions, ...config,
  };
  const callbacks = {
    setScores: (s: unknown) => record('setScores', [s]),
    setWinner: (w: unknown) => record('setWinner', [w]),
    setScreen: (s: unknown) => record('setScreen', [s]),
    setShowHelp: (v: unknown) => record('setShowHelp', [v]),
  };
  const { unmount } = renderHook(() => useGameLoop({ screen: 'game', showHelp, config: loopConfig, refs, callbacks }));

  const round = (v: number) => Number(v.toFixed(3));
  const at = (o: { x: number; y: number } | undefined) => (o ? `(${round(o.x)}, ${round(o.y)})` : '-');
  const timeline: string[] = [];
  for (frame = 1; frame <= frames; frame++) {
    jest.advanceTimersByTime(FRAME_MS);
    script(frame, game, refs);
    const run = nextFrame;
    nextFrame = undefined;
    run?.((frame * 1000) / 60);
    digest.update(JSON.stringify([
      game, refs.scoreRef.current, refs.statsRef.current, refs.shakeRef.current, refs.phaseRef.current,
      refs.lastInputRef.current, canvas.style.transform, randomCalls,
    ]));
    if (frame % SUMMARY_INTERVAL === 0) {
      const { p, c } = refs.scoreRef.current;
      timeline.push([
        `${frame}: ${refs.phaseRef.current} ${p}-${c}`,
        `パック ${game.pucks.map(at).join(' ')}`,
        `マレット ${[game.player, game.cpu, game.ally, game.enemy].filter(m => m).map(at).join(' ')}`,
        `アイテム ${game.items.map(i => i.id).join(',') || '-'}`,
        `粒 ${game.particles.length}`,
        `乱数 ${randomCalls}`,
      ].join(' / '));
    }
  }
  unmount();
  return { digest: digest.digest('hex'), timeline, events, counts, stats: refs.statsRef.current };
};

/** 下半分に来たパックの正面で待ち、近づいたら打ち返す（ときどき見逃す） */
const chasePuck: Script = (frame, game, refs) => {
  const puck = game.pucks[0];
  if (!refs.playerTargetRef || !puck || puck.y < H / 2 || frame % 400 > 330) return;
  const isNear = Math.abs(puck.y - game.player.y) < 110;
  refs.playerTargetRef.current = {
    x: Math.max(47, Math.min(W - 47, puck.x + (frame % 7) * 4 - 12)),
    y: H - 160 - (isNear && puck.y < game.player.y ? 30 : 0),
  };
};

/** パックをゴールへ向けて打ち込む */
const shoot = (game: GameState, goal: 'top' | 'bottom') => {
  Object.assign(game.pucks[0], goal === 'top' ? { x: W / 2, y: 60, vx: 0, vy: -14 } : { x: W / 2, y: H - 60, vx: 0, vy: 14 });
  // 守っているマレットを脇へよける
  for (const mallet of goal === 'top' ? [game.cpu, game.enemy] : [game.player, game.ally]) {
    if (mallet) mallet.x = 60;
  }
};

/** キーの押し方を一定の周期で変える */
const keysAt = (frame: number, period: number) => {
  const step = Math.floor(frame / period) % 5;
  return { ...createKeyboardState(), left: step === 0, right: step === 2, up: step === 1 || step === 2, down: step === 3 };
};

/** 決まったフレームで、アイテムをゴールへ入れる */
const dropItem = (game: GameState, id: string, goal: 'top' | 'bottom') => {
  game.items.push({ id, name: id, color: '#fff', icon: '', x: W / 2, y: goal === 'top' ? 40 : H - 40, vx: 0, vy: goal === 'top' ? -20 : 20, r: 24 } as GameState['items'][number]);
};

describe('試合の動きの記録', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers({ now: 1_000_000, doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'vibrate');
    Reflect.deleteProperty(navigator, 'getGamepads');
  });

  it('通常: 壊せる障害物のあるフィールドで、全種類のアイテムを使い、決着して結果画面へ進む', () => {
    const items = ['split', 'speed', 'invisible', 'shield', 'magnet', 'big'];
    expect(play({
      seed: 20261225, frames: 2400, gameMode: 'free', fieldId: 'fortress', config: { winScore: 7, difficulty: 'hard' },
      script: (frame, game, refs) => {
        if (frame < 205 || frame > 280) chasePuck(frame, game, refs);
        const turn = frame / 150;
        if (frame % 150 === 0) dropItem(game, items[turn % 6], (turn + Math.floor(turn / 6)) % 2 === 0 ? 'top' : 'bottom');
        // 障害物を3回打って壊す（しばらくすると復活する）
        if (frame === 205) game.player.x = 500;
        if ([210, 230, 250].includes(frame)) Object.assign(game.pucks[0], { x: 220, y: 1010, vx: 0, vy: 9 });
        // Hide を取ったあとに打ち返して、パックを見えなくする
        if (frame === 1215) Object.assign(game.pucks[0], { x: W / 2, y: 900, vx: 0, vy: 8 });
        if (frame > 700 && frame % 170 === 0) shoot(game, 'top');
        if (frame === 500) refs.phaseRef.current = 'paused';
        if (frame === 520) refs.phaseRef.current = 'playing';
      },
    })).toMatchSnapshot();
  });

  it('通常: 得点が無いまま続くとフィーバーになり、止まったパックは動き出す', () => {
    expect(play({
      seed: 7, frames: 1900, gameMode: 'free', fieldId: 'pillars', showHelp: true,
      script: (frame, game) => {
        // ゴールの手前で跳ね返して、得点させない
        for (const puck of game.pucks) {
          if (puck.y < 60 || puck.y > H - 60) puck.vy = puck.y < 60 ? Math.abs(puck.vy) : -Math.abs(puck.vy);
        }
        if (frame > 1300 && frame < 1400) Object.assign(game.pucks[0], { x: 90, y: 600, vx: 0, vy: 0 });
        if (frame === 1600) Object.assign(game.pucks[0], { x: W / 2, y: H / 2, vx: 0, vy: 0 });
      },
    })).toMatchSnapshot();
  });

  it('ストーリー: 動きを減らす設定で、負けて決着する', () => {
    expect(play({
      seed: 99, frames: 1500, gameMode: 'story', stageId: '2-4', fieldId: 'pillars',
      config: { aiConfig: getStoryStageBalance('2-4').ai, reducedMotion: true, bgmEnabled: false, winScore: 5 },
      script: (frame, game, refs) => {
        if (refs.keysRef) refs.keysRef.current = keysAt(frame, 23);
        if (frame % 200 === 0) shoot(game, 'bottom');
      },
    })).toMatchSnapshot();
  });

  it('2人対戦: キーボードとタッチで動かす', () => {
    expect(play({
      seed: 314, frames: 1600, gameMode: '2p-local', config: { winScore: 7, playerMalletColor: '#111111', cpuMalletColor: '#222222' },
      script: (frame, game, refs) => {
        if (refs.keysRef) refs.keysRef.current = keysAt(frame, 31);
        if (refs.player2KeysRef) refs.player2KeysRef.current = keysAt(frame, 17);
        const puck = game.pucks[0];
        const isTouching = frame % 300 > 200;
        (refs.multiTouchRef as { current: unknown }).current = {
          ...createMultiTouchState(),
          player1Position: isTouching ? { x: puck.x, y: Math.max(H / 2 + 52, puck.y + 20) } : undefined,
          player2Position: isTouching ? { x: puck.x, y: Math.min(H / 2 - 52, puck.y - 20) } : undefined,
        };
      },
    })).toMatchSnapshot();
  });

  it('2v2: 味方も敵も CPU が動かし、アイテムは味方にも効く', () => {
    const items = ['shield', 'magnet', 'big', 'speed', 'invisible', 'split'];
    expect(play({
      seed: 2718, frames: 1800, gameMode: '2v2-local', fieldId: 'wide',
      config: { winScore: 7, allyControlType: 'cpu', allyCharacterId: 'hiro', enemyCharacter1Id: 'misaki', enemyCharacter2Id: 'takuma' },
      script: (frame, game, refs) => {
        chasePuck(frame, game, refs);
        const turn = frame / 130;
        if (frame % 130 === 0) dropItem(game, items[turn % 6], (turn + Math.floor(turn / 6)) % 2 === 0 ? 'top' : 'bottom');
        // シールドが残っている間に、両方のゴールへ打ち込む
        if (frame % 130 === 60) shoot(game, turn % 2 < 1 ? 'top' : 'bottom');
      },
    })).toMatchSnapshot();
  });

  it('2v2: 3点差で勝っていて、相手の2人のマレットだけが大きくなる', () => {
    expect(play({
      seed: 577, frames: 900, gameMode: '2v2-local',
      config: { winScore: 7, allyControlType: 'cpu', allyCharacterId: 'hiro', enemyCharacter1Id: 'misaki', enemyCharacter2Id: 'takuma' },
      script: (frame, game, refs) => {
        chasePuck(frame, game, refs);
        if (frame === 230) Object.assign(refs.scoreRef.current, { p: 3, c: 0 });
      },
    })).toMatchSnapshot();
  });

  it('2v2: 味方はタッチと WASD、敵の2人はゲームパッドで動かす', () => {
    let tick = 0;
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [0, 1].map(i => ({ axes: [Math.sin(tick / 20 + i), Math.cos(tick / 33 + i)], buttons: [] })),
    });
    expect(play({
      seed: 1618, frames: 1500, gameMode: '2v2-local',
      config: { winScore: 7, allyControlType: 'human', enemy1ControlType: 'human', enemy2ControlType: 'human' },
      script: (frame, game, refs) => {
        tick = frame;
        if (refs.player2KeysRef) refs.player2KeysRef.current = keysAt(frame, 19);
        const puck = game.pucks[0];
        const isTouching = frame % 250 > 150;
        (refs.multiTouchRef as { current: unknown }).current = {
          ...createMultiTouchState(),
          player1Position: isTouching ? { x: puck.x, y: Math.max(H / 2 + 52, puck.y + 20) } : undefined,
          player2Position: isTouching && frame % 2 === 0 ? { x: W - puck.x, y: H - 200 } : undefined,
        };
        if (frame === 700 && refs.gamepadToastRef) refs.gamepadToastRef.current = { message: '接続', timestamp: Date.now() };
      },
    })).toMatchSnapshot();
  });

  it.each([
    ['速いパックと大量のアイテム', ['fastPuck', 'manyItems']],
    ['大きいマレットと狭いゴール', ['bigMallet', 'smallGoal']],
  ] as [string, ChallengeModifierName[]][])('デイリー: %s', (_title, modifiers) => {
    expect(play({
      seed: 424242, frames: 1500, gameMode: 'free', fieldId: 'zigzag', modifiers, config: { winScore: 7, difficulty: 'easy' },
      script: chasePuck,
    })).toMatchSnapshot();
  });

  it('計測つき（?perf=1）で開くと、FPS と処理時間を重ねて描き、計測値を window に出す', () => {
    const texts: string[] = [];
    const ctx = { save: jest.fn(), restore: jest.fn(), fillText: (text: string) => texts.push(text) };
    window.history.replaceState({}, '', '/air-hockey?perf=1');
    let clock = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => (clock += 2));
    try {
      const { counts } = play({ seed: 5, frames: 400, gameMode: 'free', context: ctx, script: () => {} });
      const playedFrames = counts['draw:drawHUD'];
      expect(texts.filter(t => t.startsWith('FPS: '))).toHaveLength(playedFrames);
      expect({ first: texts.slice(0, 2), last: texts.slice(-6) }).toMatchSnapshot();
      expect((window as unknown as { __ahPerfSnapshot: { sampleCount: number } }).__ahPerfSnapshot.sampleCount).toBe(playedFrames);
    } finally {
      window.history.replaceState({}, '', '/');
      Reflect.deleteProperty(window, '__ahPerfSnapshot');
    }
  });
});
