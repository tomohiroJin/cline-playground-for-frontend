/**
 * プレゼンテーション層 useGameLoop フックのテスト
 * - パラメータが5つ以下のオブジェクトにグループ化されていること
 * - screen が 'game' のときのみ rAF が開始されること
 * - screen が 'game' 以外のとき rAF がキャンセルされること
 */
import { renderHook } from '@testing-library/react';
import { useGameLoop, type GameLoopConfig, type GameLoopRefs, type GameLoopCallbacks } from './use-game-loop';
import type { GamePhase, GameState } from '../../domain/types';
import type { SoundSystem } from '../../domain/types';
import { FIELDS, ITEMS } from '../../domain/config';
import { CONSTANTS, getPlayerZone } from '../../domain/constants';
import { entityFactory } from '../../domain/entities';
import { createKeyboardState } from '../../domain/keyboard';
import { createMultiTouchState } from '../../domain/multi-touch';
import { FREE_BATTLE_CHARACTERS, PLAYER_CHARACTER } from '../../domain/characters';
import type { ChallengeModifierName } from '../../domain/daily-challenge';
import { createMatchRules } from '../../domain/match-rules';
import { AI_BEHAVIOR_PRESETS, buildFreeBattleAiConfig } from '../../domain/story-balance';
import type { AiPlayStyle } from '../../domain/character-ai-profiles';
import { renderer } from '../renderer/renderer';

// Canvas モック
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  clearRect: jest.fn(),
  fillRect: jest.fn(),
  beginPath: jest.fn(),
  arc: jest.fn(),
  fill: jest.fn(),
  stroke: jest.fn(),
  save: jest.fn(),
  restore: jest.fn(),
  translate: jest.fn(),
  rotate: jest.fn(),
  drawImage: jest.fn(),
  fillText: jest.fn(),
  measureText: jest.fn(() => ({ width: 0 })),
  createLinearGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
  createRadialGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
  setTransform: jest.fn(),
  canvas: { width: 450, height: 900 },
})) as jest.Mock;

// Renderer モック（Canvas 描画を抑制）
jest.mock('../renderer/renderer', () => ({
  renderer: {
    clear: jest.fn(),
    drawField: jest.fn(),
    drawMallet: jest.fn(),
    drawPuck: jest.fn(),
    drawItem: jest.fn(),
    drawItemCue: jest.fn(),
    drawItemHint: jest.fn(),
    drawCountdown: jest.fn(),
    drawPauseOverlay: jest.fn(),
    drawEffectZones: jest.fn(),
    drawParticles: jest.fn(),
    drawShockwave: jest.fn(),
    drawGoalEffect: jest.fn(),
    drawHelp: jest.fn(),
    drawHUD: jest.fn(),
    drawFlash: jest.fn(),
    drawFeverEffect: jest.fn(),
    drawCombo: jest.fn(),
    drawShield: jest.fn(),
    drawMagnetEffect: jest.fn(),
    drawVignette: jest.fn(),
    drawReaction: jest.fn(),
    drawToast: jest.fn(),
  },
}));

// rAF モック
let rafCallback: FrameRequestCallback | null = null;
/** 画面更新の時刻（60Hz で進める） */
let rafTime = 0;
const mockRAF = jest.fn((cb: FrameRequestCallback) => {
  rafCallback = cb;
  return 1;
});
const mockCAF = jest.fn();
(global as unknown as Record<string, unknown>).requestAnimationFrame = mockRAF;
(global as unknown as Record<string, unknown>).cancelAnimationFrame = mockCAF;

describe('useGameLoop（プレゼンテーション層）', () => {
  const createMockSound = (): SoundSystem => ({
    hit: jest.fn(),
    wall: jest.fn(),
    goal: jest.fn(),
    lose: jest.fn(),
    start: jest.fn(),
    countdown: jest.fn(),
    go: jest.fn(),
    item: jest.fn(),
    bgmStart: jest.fn(),
    bgmStop: jest.fn(),
    bgmSetTempo: jest.fn(),
    setBgmVolume: jest.fn(),
    setSeVolume: jest.fn(),
    setMuted: jest.fn(),
  });

  const createMockRefs = (): GameLoopRefs => ({
    gameRef: { current: null },
    canvasRef: { current: document.createElement('canvas') },
    lastInputRef: { current: 0 },
    scoreRef: { current: { p: 0, c: 0 } },
    phaseRef: { current: 'countdown' as GamePhase },
    countdownStartRef: { current: Date.now() },
    shakeRef: { current: null },
    statsRef: { current: entityFactory.createMatchStats() },
    matchStartRef: { current: Date.now() },
  });

  const createDefaultConfig = (): GameLoopConfig => ({
    difficulty: 'normal',
    field: FIELDS[0],
    winScore: 3,
    getSound: () => createMockSound(),
    bgmEnabled: false,
  });

  const createMockCallbacks = (): GameLoopCallbacks => ({
    setScores: jest.fn(),
    setWinner: jest.fn(),
    setScreen: jest.fn(),
    setShowHelp: jest.fn(),
  });

  beforeEach(() => {
    jest.clearAllMocks();
    rafCallback = null;
  });

  describe('パラメータインターフェース', () => {
    it('5つのフィールドを持つ単一オブジェクトでパラメータを受け取る', () => {
      // useGameLoop が呼び出し可能であることを確認
      const { unmount } = renderHook(() =>
        useGameLoop({
          screen: 'menu',
          showHelp: false,
          config: createDefaultConfig(),
          refs: createMockRefs(),
          callbacks: createMockCallbacks(),
        })
      );
      unmount();
      // エラーなく呼び出しが完了すれば OK
    });
  });

  describe('GameLoopConfig', () => {
    it('gameMode を指定できる', () => {
      const config: GameLoopConfig = {
        ...createDefaultConfig(),
        gameMode: '2p-local',
      };
      expect(config.gameMode).toBe('2p-local');
    });

    it('gameMode を省略するとデフォルトは undefined（後方互換）', () => {
      const config = createDefaultConfig();
      expect(config.gameMode).toBeUndefined();
    });
  });

  describe('GameLoopRefs', () => {
    it('player2KeysRef を含められる', () => {
      const refs = {
        ...createMockRefs(),
        player2KeysRef: { current: { up: false, down: false, left: false, right: false } },
      };
      expect(refs.player2KeysRef).toBeDefined();
    });
  });

  describe('rAF 管理', () => {
    it('screen が game のとき requestAnimationFrame が呼ばれる', () => {
      const { unmount } = renderHook(() =>
        useGameLoop({
          screen: 'game',
          showHelp: false,
          config: createDefaultConfig(),
          refs: createMockRefs(),
          callbacks: createMockCallbacks(),
        })
      );

      expect(mockRAF).toHaveBeenCalled();
      unmount();
    });

    it('screen が menu のとき requestAnimationFrame が呼ばれない', () => {
      const { unmount } = renderHook(() =>
        useGameLoop({
          screen: 'menu',
          showHelp: false,
          config: createDefaultConfig(),
          refs: createMockRefs(),
          callbacks: createMockCallbacks(),
        })
      );

      expect(mockRAF).not.toHaveBeenCalled();
      unmount();
    });

    it('アンマウント時に cancelAnimationFrame が呼ばれる', () => {
      const { unmount } = renderHook(() =>
        useGameLoop({
          screen: 'game',
          showHelp: false,
          config: createDefaultConfig(),
          refs: createMockRefs(),
          callbacks: createMockCallbacks(),
        })
      );

      unmount();
      expect(mockCAF).toHaveBeenCalled();
    });
  });

  describe('1フレームごとの進行', () => {
    const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;
    const fieldOf = (id: string) => FIELDS.find(f => f.id === id)!;

    /** 試合中の状態でループを動かし、1フレームずつ進められるようにする */
    const startMatch = (
      { phase = 'playing', field = FIELDS[0], config = {}, prepare }: {
        phase?: GamePhase;
        field?: GameLoopConfig['field'];
        config?: Partial<GameLoopConfig>;
        prepare?: (game: GameState, refs: GameLoopRefs) => void;
      } = {}
    ) => {
      const sound = createMockSound();
      const callbacks = createMockCallbacks();
      const game = entityFactory.createGameState(Math.random, Date.now(), CONSTANTS, field);
      const refs: GameLoopRefs = {
        ...createMockRefs(),
        gameRef: { current: game },
        phaseRef: { current: phase },
      };
      prepare?.(game, refs);
      const { unmount } = renderHook(() =>
        useGameLoop({
          screen: 'game',
          showHelp: false,
          config: { ...createDefaultConfig(), field, getSound: () => sound, ...config },
          refs,
          callbacks,
        })
      );
      /** 時計を ms 進めてから1フレーム実行する */
      const frame = (ms = 0) => {
        jest.advanceTimersByTime(ms);
        const callback = rafCallback;
        rafCallback = null;
        rafTime += 1000 / 60;
        callback?.(rafTime);
      };
      return { game, refs, sound, callbacks, frame, unmount };
    };

    /** 上（CPU 側）のゴールへ入る直前のパック（守っている CPU のマレットには触れない位置） */
    const puckAtTopGoal = () => entityFactory.createPuck(W / 2, 6, 0, -5);
    /** 下（プレイヤー側）のゴールへ入る直前のパック */
    const puckAtBottomGoal = () => entityFactory.createPuck(W / 2, H - 8, 0, 5);

    beforeEach(() => {
      jest.useFakeTimers({
        now: 1_000_000,
        doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
      });
      jest.spyOn(Math, 'random').mockReturnValue(0.5);
    });

    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    describe('カウントダウンとポーズ', () => {
      it('3・2・1・GO の順に音を鳴らし、終わると試合と BGM が始まる', () => {
        const m = startMatch({ phase: 'countdown', config: { bgmEnabled: true } });
        const { x, y } = m.game.pucks[0];
        m.frame();
        m.frame(1000);
        m.frame(1000);
        expect(jest.mocked(renderer.drawCountdown).mock.calls.map(c => c[1])).toEqual([3, 2, 1]);
        expect(m.sound.countdown).toHaveBeenCalledTimes(3);
        expect(m.sound.go).not.toHaveBeenCalled();

        m.frame(1000);
        expect(m.sound.go).toHaveBeenCalledTimes(1);
        expect(m.refs.phaseRef.current).toBe('countdown');

        m.frame(500);
        expect(m.refs.phaseRef.current).toBe('playing');
        expect(m.sound.bgmStart).toHaveBeenCalledTimes(1);
        // カウントダウンの間はパックが動かない
        expect(m.game.pucks[0]).toMatchObject({ x, y });
      });

      it('ポーズ中はパックが動かず、幕を描く', () => {
        const m = startMatch({ phase: 'paused' });
        const { x, y } = m.game.pucks[0];
        m.frame(16);
        expect(m.game.pucks[0]).toMatchObject({ x, y });
        expect(renderer.drawPauseOverlay).toHaveBeenCalled();
      });
    });

    describe('得点', () => {
      it('上のゴールに入るとプレイヤーの得点になり、得点の音が鳴る', () => {
        const m = startMatch({ prepare: g => { g.pucks = [puckAtTopGoal()]; } });
        m.frame(16);
        expect(m.callbacks.setScores).toHaveBeenCalledWith({ p: 1, c: 0 });
        expect(m.sound.goal).toHaveBeenCalledTimes(1);
        expect(m.sound.lose).not.toHaveBeenCalled();
        // 次のパックは中央から、点を取られた側へ向かう
        expect(m.game.pucks).toHaveLength(1);
        expect(m.game.pucks[0]).toMatchObject({ x: W / 2, y: H / 2, vy: -1.5 });
      });

      it('下のゴールに入ると CPU の得点になり、失点の音が鳴る', () => {
        const m = startMatch({ prepare: g => { g.pucks = [puckAtBottomGoal()]; } });
        m.frame(16);
        expect(m.callbacks.setScores).toHaveBeenCalledWith({ p: 0, c: 1 });
        expect(m.sound.lose).toHaveBeenCalledTimes(1);
        expect(m.sound.goal).not.toHaveBeenCalled();
        expect(m.game.pucks[0].vy).toBe(1.5);
      });

      it('失点すると、負けている点差が統計に残る', () => {
        const m = startMatch({
          config: { winScore: 7 },
          prepare: (g, refs) => {
            g.pucks = [puckAtBottomGoal()];
            refs.scoreRef.current = { p: 1, c: 2 };
          },
        });
        m.frame(16);
        expect(m.refs.statsRef.current.maxDeficit).toBe(2);
      });

      it('続けて取るとコンボが増え、相手が取ると1に戻る', () => {
        const m = startMatch({
          config: { winScore: 7 },
          prepare: g => { g.pucks = [puckAtTopGoal()]; },
        });
        m.frame(16);
        expect(m.game.combo).toEqual({ count: 1, lastScorer: 'player' });
        m.game.pucks = [puckAtTopGoal()];
        m.game.cpu.x = 60;
        m.frame(CONSTANTS.TIMING.GOAL_EFFECT);
        expect(m.game.combo).toEqual({ count: 2, lastScorer: 'player' });
        m.game.pucks = [puckAtBottomGoal()];
        m.frame(CONSTANTS.TIMING.GOAL_EFFECT);
        expect(m.game.combo).toEqual({ count: 1, lastScorer: 'cpu' });
      });

      it('ゴールの演出が終わるまでパックは動かない', () => {
        const m = startMatch({ prepare: g => { g.pucks = [puckAtTopGoal()]; } });
        m.frame(16);
        m.frame(CONSTANTS.TIMING.GOAL_EFFECT - 1);
        expect(m.game.pucks[0].y).toBe(H / 2);
        m.frame(1);
        expect(m.game.pucks[0].y).toBeLessThan(H / 2);
      });

      it('スローモーションが終わると画面が揺れ、300ms で収まる', () => {
        const m = startMatch({ prepare: g => { g.pucks = [puckAtTopGoal()]; } });
        m.frame(16);
        m.frame(399);
        expect(m.refs.shakeRef.current).toBeNull();
        m.frame(1);
        expect(m.refs.shakeRef.current).toMatchObject({ intensity: 8, duration: 300 });
        m.frame(299);
        expect(m.refs.shakeRef.current).not.toBeNull();
        m.frame(1);
        expect(m.refs.shakeRef.current).toBeNull();
      });

      it.each([
        ['player', { p: 2, c: 0 }, puckAtTopGoal],
        ['cpu', { p: 0, c: 2 }, puckAtBottomGoal],
      ] as const)('勝利スコアに届くと 1500ms 後に %s の勝ちで結果画面へ進む', (winner, scores, puck) => {
        const m = startMatch({
          prepare: (g, refs) => {
            g.pucks = [puck()];
            refs.scoreRef.current = { ...scores };
          },
        });
        m.frame(16);
        jest.advanceTimersByTime(1499);
        expect(m.callbacks.setScreen).not.toHaveBeenCalled();
        jest.advanceTimersByTime(1);
        expect(m.callbacks.setWinner).toHaveBeenCalledWith(winner);
        expect(m.callbacks.setScreen).toHaveBeenCalledWith('result');
        expect(m.sound.bgmStop).toHaveBeenCalled();
        expect(m.refs.statsRef.current.matchDuration).toBe(16);
      });

      it('結果画面へ進む前に画面を離れると遷移しない', () => {
        const m = startMatch({
          config: { winScore: 1 },
          prepare: g => { g.pucks = [puckAtTopGoal()]; },
        });
        m.frame(16);
        m.unmount();
        jest.advanceTimersByTime(2000);
        expect(m.callbacks.setScreen).not.toHaveBeenCalled();
      });

      it('シールドは1回だけゴールを防ぐ', () => {
        const m = startMatch({
          prepare: g => {
            g.pucks = [puckAtBottomGoal()];
            g.effects.player.shield = true;
          },
        });
        m.frame(16);
        expect(m.callbacks.setScores).not.toHaveBeenCalled();
        expect(m.game.effects.player.shield).toBe(false);
        expect(m.game.pucks[0].vy).toBeLessThan(0);
      });
    });

    describe('ゴールのスローモーション', () => {
      it.each([
        ['上', puckAtTopGoal, 0],
        ['下', puckAtBottomGoal, H],
      ] as const)('%sのゴールに入ると 400ms のあいだ周辺が暗くなり、パックが0.3倍の速さで進む', (_name, createScored, goalY) => {
        const drawnPucks = () => jest.mocked(renderer.drawPuck).mock.calls.map(c => c[1]);
        const m = startMatch({ prepare: g => { g.pucks = [createScored()]; } });
        m.frame(16);
        // 得点したフレームでも、次のパックではなく入ったパックを描く
        expect(drawnPucks()).toHaveLength(1);
        const [scored] = drawnPucks();
        const { y, vy } = scored;
        expect(Math.abs(y - goalY)).toBeLessThan(5);
        jest.clearAllMocks();

        m.frame(16);
        expect(renderer.drawVignette).toHaveBeenCalledTimes(1);
        expect(renderer.drawGoalEffect).not.toHaveBeenCalled();
        expect(drawnPucks()).toEqual([scored]);
        expect(scored.y - y).toBeCloseTo(vy * 0.3);

        m.frame(383);
        expect(renderer.drawVignette).toHaveBeenCalledTimes(2);
        m.frame(1);
        expect(renderer.drawVignette).toHaveBeenCalledTimes(2);
      });

      it('打った瞬間にゴールへ入っても、一瞬の停止を挟まずに入ったパックを見せる', () => {
        const m = startMatch({
          config: { gameMode: '2p-local' },
          prepare: (g, refs) => {
            // 上の人が、背後のパックを自分のゴールへ押し込む
            Object.assign(g.cpu, { x: W / 2, y: 80 });
            g.pucks = [entityFactory.createPuck(W / 2, 20, 0, 0)];
            refs.player2KeysRef = { current: { ...createKeyboardState(), up: true } };
          },
        });
        m.frame(16);
        expect(m.refs.statsRef.current.cpuHits).toBe(1);
        expect(m.refs.scoreRef.current).toEqual({ p: 1, c: 0 });
        jest.clearAllMocks();
        m.frame(16);
        expect(renderer.drawVignette).toHaveBeenCalledTimes(1);
      });

      it('終わると破片が飛び、ゴールの文字が出る', () => {
        // 相手のマレットに触れると打撃の火花も飛ぶので、脇へよけておく
        const m = startMatch({ prepare: g => { g.cpu.x = 100; g.pucks = [puckAtTopGoal()]; } });
        m.frame(16);
        m.frame(399);
        expect(m.game.particles).toHaveLength(0);
        m.frame(1);
        expect(m.game.particles).toHaveLength(20);
        expect(renderer.drawGoalEffect).toHaveBeenCalledTimes(1);
        m.frame(16);
        // 破片は一度しか出さない
        expect(m.game.particles).toHaveLength(20);
      });

      it('動きを減らす設定では、スローモーションを挟まずにゴールの演出へ進む', () => {
        const m = startMatch({ config: { reducedMotion: true }, prepare: g => { g.pucks = [puckAtTopGoal()]; } });
        m.frame(16);
        m.frame(16);
        expect(renderer.drawVignette).not.toHaveBeenCalled();
        expect(renderer.drawGoalEffect).toHaveBeenCalledTimes(1);
      });
    });

    describe('ゴールのときのセリフ', () => {
      const player = PLAYER_CHARACTER.reactions;
      const cpu = FREE_BATTLE_CHARACTERS.normal.reactions;
      const goal = (puck: () => ReturnType<typeof puckAtTopGoal>, winScore = 7) => startMatch({
        config: { winScore, playerReaction: player, cpuReaction: cpu },
        prepare: g => { g.pucks = [puck()]; },
      });
      /** 直前のフレームで描いたセリフを、側ごとに返す */
      const drawn = () => Object.fromEntries(jest.mocked(renderer.drawReaction).mock.calls.map(c => [c[2], c[1]]));

      it('プレイヤーが決めると、プレイヤーは得点・相手は失点のセリフを言う', () => {
        const m = goal(puckAtTopGoal);
        m.frame(16);
        m.frame(16);
        expect(player.onScore).toContain(drawn().player);
        expect(cpu.onConcede).toContain(drawn().cpu);
      });

      it('相手が決めると、相手は得点・プレイヤーは失点のセリフを言う', () => {
        const m = goal(puckAtBottomGoal);
        m.frame(16);
        m.frame(16);
        expect(player.onConcede).toContain(drawn().player);
        expect(cpu.onScore).toContain(drawn().cpu);
      });

      it.each([
        ['勝つ', puckAtTopGoal, player.onWin, cpu.onLose],
        ['負ける', puckAtBottomGoal, player.onLose, cpu.onWin],
      ] as const)('決着のゴールで%sと、勝敗のセリフに変わる', (_name, puck, playerTexts, cpuTexts) => {
        const m = goal(puck, 1);
        m.frame(16);
        m.frame(16);
        expect(playerTexts).toContain(drawn().player);
        expect(cpuTexts).toContain(drawn().cpu);
      });

      it('同じゴールの間はセリフが変わらず、試合が再開すると消える', () => {
        const m = goal(puckAtTopGoal);
        m.frame(16);
        m.frame(16);
        const first = drawn();
        jest.mocked(Math.random).mockReturnValue(0);
        m.frame(1000);
        expect(drawn()).toEqual(first);
        jest.clearAllMocks();
        m.frame(484);
        expect(renderer.drawReaction).not.toHaveBeenCalled();
      });

      it('決着のあとも演出は動き続け、結果画面へ進むまで試合は再開しない', () => {
        const m = goal(puckAtTopGoal, 1);
        m.frame(16);
        m.frame(400);
        expect(renderer.drawGoalEffect).toHaveBeenCalledTimes(1);
        const { y } = m.game.pucks[0];
        // 結果画面へのタイマーより先に、演出の時間を過ぎたフレームが来ても試合を動かさない
        jest.setSystemTime(Date.now() + 5000);
        m.frame(0);
        expect(m.game.pucks[0].y).toBe(y);
        expect(m.callbacks.setScreen).not.toHaveBeenCalled();
      });
    });

    describe('3点差が付いたときの補正', () => {
      // 端から 4px 内側。補正でゴールが 10%（片側 8px）狭まると外れる位置
      const edgeX = W / 2 + FIELDS[0].goalSize / 2 - 4;
      const shoot = (cpuScore: number) => startMatch({
        config: { winScore: 7 },
        prepare: (g, refs) => {
          g.pucks = [entityFactory.createPuck(edgeX, H - 8, 0, 5)];
          refs.scoreRef.current = { p: 0, c: cpuScore };
        },
      });

      it('2点差ではゴールの端に入ると失点する', () => {
        const m = shoot(2);
        m.frame(16);
        expect(m.callbacks.setScores).toHaveBeenCalledWith({ p: 0, c: 3 });
      });

      it('3点差で負けている側のゴールは狭くなり、同じ位置では失点しない', () => {
        const m = shoot(3);
        m.frame(16);
        expect(m.callbacks.setScores).not.toHaveBeenCalled();
      });

      it('2v2 で3点差が付くと、負けているチームの2人だけが大きくなる', () => {
        const m = startMatch({
          config: { gameMode: '2v2-local' },
          prepare: (g, refs) => {
            const pair = entityFactory.createGameState(Math.random, Date.now(), CONSTANTS, FIELDS[0], true);
            Object.assign(g, pair);
            refs.scoreRef.current = { p: 3, c: 0 };
          },
        });
        jest.mocked(renderer.drawMallet).mockClear();
        m.frame(16);
        const scaleOf = (mallet: unknown) =>
          jest.mocked(renderer.drawMallet).mock.calls.find(c => c[1] === mallet)?.[5];
        expect([m.game.player, m.game.ally].map(scaleOf)).toEqual([1, 1]);
        expect([m.game.cpu, m.game.enemy].map(scaleOf)).toEqual([1.1, 1.1]);
      });

      it('3点差で負けている側のゴールとシールドは、判定と同じ幅で描く', () => {
        const base = FIELDS[0].goalSize;
        const m = startMatch({
          prepare: (g, refs) => {
            refs.scoreRef.current = { p: 0, c: 3 };
            g.effects.player.shield = true;
            g.effects.cpu.shield = true;
          },
        });
        jest.mocked(renderer.drawField).mockClear();
        jest.mocked(renderer.drawShield).mockClear();
        m.frame(16);
        const goalSizeOf = jest.mocked(renderer.drawField).mock.calls[0][5]!;
        expect([goalSizeOf('player'), goalSizeOf('cpu')]).toEqual([base * 0.9, base]);
        expect(jest.mocked(renderer.drawShield).mock.calls.map(c => [c[1], c[2]])).toEqual([[true, base * 0.9], [false, base]]);
      });

      it('3点差で負けている側のマレットは 10% 大きくなる', () => {
        const m = shoot(3);
        m.frame(16);
        const scaleOf = (mallet: unknown) =>
          jest.mocked(renderer.drawMallet).mock.calls.find(c => c[1] === mallet)?.[5];
        expect(scaleOf(m.game.player)).toBeCloseTo(1.1);
        expect(scaleOf(m.game.cpu)).toBe(1);
      });
    });

    describe('壁とマレット', () => {
      it('ゴール前で打ち返すとセーブに数え、最高速度を記録する', () => {
        const m = startMatch({
          prepare: g => { g.pucks = [entityFactory.createPuck(g.player.x - 65, g.player.y, 5, 0)]; },
        });
        m.frame(16);
        expect(m.refs.statsRef.current).toMatchObject({ playerHits: 1, playerSaves: 1, cpuHits: 0, cpuSaves: 0 });
        expect(m.refs.statsRef.current.maxPuckSpeed).toBeCloseTo(5 * CONSTANTS.PHYSICS.FRICTION);
      });

      it('壁に当たると音が鳴って跳ね返る', () => {
        const m = startMatch({ prepare: g => { g.pucks = [entityFactory.createPuck(27, 500, -5, 0)]; } });
        m.frame(16);
        expect(m.sound.wall).toHaveBeenCalledTimes(1);
        expect(m.game.pucks[0].vx).toBeGreaterThan(0);
      });

      it('マレットに当たると打撃音が鳴り、打った数を数える', () => {
        const m = startMatch({
          prepare: g => { g.pucks = [entityFactory.createPuck(g.player.x, g.player.y - 65, 0, 5)]; },
        });
        m.frame(16);
        expect(m.sound.hit).toHaveBeenCalledTimes(1);
        expect(m.refs.statsRef.current.playerHits).toBe(1);
        expect(m.game.pucks[0].vy).toBeLessThan(0);
        // 止まったマレットに触れただけでは画面を揺らさない
        expect(m.refs.shakeRef.current).toBeNull();
      });

      const strongHit = (reducedMotion: boolean) => startMatch({
        config: { reducedMotion },
        prepare: (g, refs) => {
          const { x, y } = g.player;
          refs.playerTargetRef = { current: { x, y: y - 10 } };
          g.pucks = [entityFactory.createPuck(x, y - 65, 0, 5)];
        },
      });

      it('強く打つと画面が揺れ、パックが一瞬止まる', () => {
        const m = strongHit(false);
        m.frame(16);
        const { y } = m.game.pucks[0];
        expect(m.refs.shakeRef.current).not.toBeNull();
        for (let i = 0; i < 6; i++) m.frame(16);
        expect(m.game.pucks[0].y).toBe(y);
        m.frame(16);
        expect(m.game.pucks[0].y).toBeLessThan(y);
      });

      it('動きを減らす設定では、強く打っても揺れも止まりもしない', () => {
        const m = strongHit(true);
        m.frame(16);
        const { y } = m.game.pucks[0];
        expect(m.sound.hit).toHaveBeenCalledTimes(1);
        expect(m.refs.shakeRef.current).toBeNull();
        m.frame(16);
        expect(m.game.pucks[0].y).toBeLessThan(y);
      });
    });

    describe('振って当てた打球', () => {
      /** パックの下から、1フレームに speed ずつ上へ振る */
      const swing = (speed: number, config: Partial<GameLoopConfig> = {}, prepare?: (game: GameState) => void) => {
        const m = startMatch({
          config,
          prepare: (g, refs) => {
            Object.assign(g.player, { x: W / 2, y: H - 200 });
            g.pucks = [entityFactory.createPuck(W / 2, H - 200 - 70, 0, 0)];
            refs.playerTargetRef = { current: null };
            prepare?.(g);
          },
        });
        const move = (dy = -speed) => {
          m.refs.playerTargetRef!.current = { x: W / 2, y: Math.max(652, m.game.player.y + dy) };
          m.frame(16);
        };
        return { ...m, move };
      };

      it.each([10, 30, 60])('1フレームに %dpx の速さで振り抜くと、打った数・音・火花が1回ずつになる', speed => {
        const m = swing(speed);
        let bursts = 0;
        for (let i = 0; i < 12; i++) {
          const before = m.game.particles.length;
          m.move();
          if (m.game.particles.length > before) bursts++;
        }
        expect(m.refs.statsRef.current.playerHits).toBe(1);
        expect(m.sound.hit).toHaveBeenCalledTimes(1);
        expect(bursts).toBe(1);
        expect(m.game.pucks[0].vy).toBeLessThan(0);
      });

      it('一瞬止まる間に手が先へ進んでも、打ったパックを追い越さない', () => {
        const m = swing(30);
        m.move();
        expect(m.refs.statsRef.current.playerHits).toBe(1);
        // 止まっている間に、手は 210px 先へ進んでいる
        for (let i = 0; i < 6; i++) m.frame(16);
        m.move(-210);
        expect(m.game.pucks[0].y).toBeLessThan(m.game.player.y);
        expect(m.game.pucks[0].vy).toBeLessThan(0);
        expect(m.refs.statsRef.current.playerHits).toBe(1);
      });

      it('軽く触れてから強く振り抜くと、反応はもう一度出るが、打った数は1回のまま', () => {
        const m = swing(0, { reducedMotion: true });
        m.move(-8);
        m.game.pucks[0].vy = -6;
        m.game.pucks[0].lastHit!.speed = 6;
        m.move(-30);
        expect(m.sound.hit).toHaveBeenCalledTimes(2);
        expect(m.refs.statsRef.current.playerHits).toBe(1);
      });

      it('間を空けて打ち直すと、別の1回として数える', () => {
        const m = swing(20, { reducedMotion: true });
        m.move();
        jest.advanceTimersByTime(500);
        Object.assign(m.game.pucks[0], { x: W / 2, y: m.game.player.y - 70, vx: 0, vy: 0 });
        m.move();
        expect(m.refs.statsRef.current.playerHits).toBe(2);
      });

      it('Hide の効果は、振って当てた打球にも1回だけ付く', () => {
        const m = swing(30, {}, g => { g.effects.player.invisible = 5; });
        for (let i = 0; i < 9; i++) m.move();
        expect(m.game.effects.player.invisible).toBe(4);
        expect(m.game.pucks[0].visible).toBe(false);
      });

      it('どれだけ速く振っても、打球の速さは上限を超えない', () => {
        const m = swing(120);
        m.move(-60);
        expect(m.refs.statsRef.current.playerHits).toBe(1);
        expect(m.refs.statsRef.current.maxPuckSpeed).toBeLessThanOrEqual(CONSTANTS.PHYSICS.MAX_SHOT_SPEED);
        expect(m.refs.statsRef.current.maxPuckSpeed).toBeGreaterThan(CONSTANTS.PHYSICS.MAX_POWER);
      });
    });

    describe('止めたマレット', () => {
      /** マレットを1フレームで distance だけ動かして止め、上から来たパックが跳ね返った速さ */
      const bounceAfterMove = (distance: number, mode: 'mouse' | 'keyboard') => {
        const m = startMatch({
          config: { reducedMotion: true },
          prepare: (g, refs) => {
            Object.assign(g.player, { x: 300 - distance, y: H - 200 });
            g.pucks = [entityFactory.createPuck(100, 700, 0, 0)];
            refs.playerTargetRef = { current: null };
            refs.keysRef = { current: createKeyboardState() };
          },
        });
        if (mode === 'mouse') {
          m.refs.playerTargetRef!.current = { x: 300, y: H - 200 };
        } else {
          m.refs.keysRef!.current = { ...createKeyboardState(), right: true };
        }
        m.frame(16);
        m.refs.keysRef!.current = createKeyboardState();
        m.game.pucks = [entityFactory.createPuck(m.game.player.x, H - 200 - 70, 0, 8)];
        m.frame(16);
        expect(m.refs.statsRef.current.playerHits).toBe(1);
        const { vx, vy } = m.game.pucks[0];
        return Math.hypot(vx, vy);
      };

      it('速く動かして止めた後の跳ね返りは、ゆっくり動かして止めたときと同じ速さになる', () => {
        expect(bounceAfterMove(200, 'mouse')).toBeCloseTo(bounceAfterMove(2, 'mouse'));
      });

      it('キーを離したあとも、前の速さが残らない', () => {
        expect(bounceAfterMove(8, 'keyboard')).toBeCloseTo(bounceAfterMove(2, 'mouse'));
      });

      it('2人対戦のタッチでも、1P の振った速さが消えない', () => {
        const position = { x: 300, y: 900 };
        const m = startMatch({
          config: { gameMode: '2p-local' },
          prepare: (g, refs) => {
            Object.assign(g.player, { x: 300, y: 920 });
            // 同じ指の動きが、マウスと同じ経路とマルチタッチの両方から届く
            refs.playerTargetRef = { current: { ...position } };
            refs.multiTouchRef = { current: { ...createMultiTouchState(), player1Position: position } };
          },
        });
        m.frame(16);
        expect(m.game.player).toMatchObject({ ...position, vx: 0, vy: -20 });
      });

      it('2人対戦の相手も、手を止めると前の速さが残らない', () => {
        const m = startMatch({
          config: { gameMode: '2p-local' },
          prepare: (g, refs) => {
            Object.assign(g.cpu, { vx: 80, vy: 40 });
            refs.player2KeysRef = { current: createKeyboardState() };
          },
        });
        m.frame(16);
        expect(m.game.cpu).toMatchObject({ vx: 0, vy: 0 });
      });
    });

    describe('パックがフィールドの外に残らない', () => {
      const zone = getPlayerZone('player1', CONSTANTS);
      const isInsideField = ({ x, y }: { x: number; y: number }) => x > 0 && x < W && y > 0 && y < H;

      it.each([
        ['左の壁', { x: zone.minX + 60, y: 900 }, { x: zone.minX, y: 900 }],
        ['右の壁', { x: zone.maxX - 60, y: 900 }, { x: zone.maxX, y: 900 }],
        ['左下の隅', { x: zone.minX + 60, y: zone.maxY - 60 }, { x: zone.minX, y: zone.maxY }],
        ['右下の隅', { x: zone.maxX - 60, y: zone.maxY - 60 }, { x: zone.maxX, y: zone.maxY }],
        ['下の壁', { x: 150, y: zone.maxY - 60 }, { x: 150, y: zone.maxY }],
      ])('%sへマレットで押し込んだままにしても、すき間から抜ける', (_wall, from, to) => {
        const targetRef: { current: { x: number; y: number } | null } = { current: null };
        const m = startMatch({
          prepare: (g, refs) => {
            Object.assign(g.player, from);
            g.pucks = [entityFactory.createPuck((from.x + to.x) / 2, (from.y + to.y) / 2, 0, 0)];
            refs.playerTargetRef = targetRef;
          },
        });
        const outsideFrames: number[] = [];
        for (let i = 0; i < 60; i++) {
          // 押し込んだあとも、マウスは細かく動き続ける
          targetRef.current = { x: to.x, y: to.y };
          m.frame(16);
          if (!m.game.pucks.every(isInsideField)) outsideFrames.push(i);
        }
        expect(outsideFrames).toEqual([]);
        const [puck] = m.game.pucks;
        expect(Math.hypot(puck.x - to.x, puck.y - to.y)).toBeGreaterThan(CONSTANTS.SIZES.MALLET + CONSTANTS.SIZES.PUCK);
      });

      it.each([
        ['下のゴール', { p: 0, c: 3 }, H - 60, 6],
        ['上のゴール', { p: 3, c: 0 }, 60, -6],
      ])('3点差で狭くなった%sの端に当たると、跳ね返る', (_label, score, y, vy) => {
        const m = startMatch({
          prepare: (g, refs) => {
            refs.scoreRef.current = { ...score };
            g.player.x = 500;
            g.cpu.x = 500;
            g.pucks = [entityFactory.createPuck(W / 2 - FIELDS[0].goalSize / 2 + 4, y, 0, vy)];
          },
        });
        for (let i = 0; i < 30; i++) m.frame(16);
        expect(m.game.pucks.every(isInsideField)).toBe(true);
        expect(Math.sign(m.game.pucks[0].vy)).toBe(-Math.sign(vy));
        expect(m.callbacks.setScores).not.toHaveBeenCalled();
      });
    });

    describe('複数のパックを同時に押し出したとき', () => {
      /** 真上へ動くマレットで、並んだパックをまとめて押し出す */
      const pushTogether = (xs: number[]) => {
        const targetRef = { current: { x: 300, y: 860 } as { x: number; y: number } | null };
        const m = startMatch({
          prepare: (g, refs) => {
            Object.assign(g.player, { x: 300, y: 900 });
            g.cpu.x = 60;
            g.pucks = xs.map(x => entityFactory.createPuck(x, 850, 0, 1));
            refs.playerTargetRef = targetRef;
          },
        });
        m.frame(16);
        return m;
      };

      it.each([[[290, 310]], [[280, 300, 320]]])('パックの位置と速さがそろわない（%j）', xs => {
        const { pucks } = pushTogether(xs).game;
        expect(new Set(pucks.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)).size).toBe(xs.length);
        expect(new Set(pucks.map(p => `${p.vx.toFixed(2)},${p.vy.toFixed(2)}`)).size).toBe(xs.length);
      });

      it('1つのパックは、これまで通りマレットの動いた向きへ飛ぶ', () => {
        const [puck] = pushTogether([290]).game.pucks;
        expect(puck.x).toBe(300);
        expect(puck.vx).toBe(0);
        expect(puck.vy).toBeLessThan(0);
      });

      it('真上のゴールに入るのは1つだけで、続けて得点にならない', () => {
        const m = pushTogether([290, 310]);
        // ゴールに入り、演出が終わって少しするまで進める
        for (let i = 0; i < 200; i++) {
          m.game.cpu.x = 60;
          m.frame(16);
        }
        expect(m.refs.scoreRef.current).toEqual({ p: 1, c: 0 });
      });

      it('壁との間に2つ挟まれても、重ならずに抜ける', () => {
        const m = startMatch({
          prepare: g => {
            Object.assign(g.player, { x: 47, y: 900 });
            g.pucks = [entityFactory.createPuck(20, 890, -5, 0), entityFactory.createPuck(18, 895, -5, 0)];
          },
        });
        for (let i = 0; i < 5; i++) m.frame(16);
        const [a, b] = m.game.pucks;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(5);
      });

      it('別々に飛んでいる2つのパックが続けて入ると、これまで通り2点になる', () => {
        const m = startMatch({
          prepare: g => {
            g.cpu.x = 60;
            g.pucks = [entityFactory.createPuck(W / 2 - 30, 60, 0, -8), entityFactory.createPuck(W / 2 + 30, 120, 0, -8)];
          },
        });
        for (let i = 0; i < 200; i++) {
          m.game.cpu.x = 60;
          m.frame(16);
        }
        expect(m.refs.scoreRef.current).toEqual({ p: 2, c: 0 });
      });
    });

    describe('画面の更新回数', () => {
      /** 画面を1回更新する（偽の時計は 1ms 未満を切り捨てるので、端数を積んでから進める） */
      const refresh = (ms: number) => {
        const elapsed = Math.round(rafTime + ms) - Math.round(rafTime);
        rafTime += ms;
        jest.advanceTimersByTime(elapsed);
        const callback = rafCallback;
        rafCallback = null;
        callback?.(rafTime);
      };

      /** 指定した更新回数の画面で1秒進め、パックの位置と描いた回数を返す */
      const runOneSecond = (hz: number) => {
        const m = startMatch({ prepare: g => { g.pucks = [entityFactory.createPuck(100, H / 2, 4, 0)]; } });
        jest.mocked(renderer.clear).mockClear();
        refresh(0);
        for (let i = 0; i < hz; i++) refresh(1000 / hz);
        const draws = jest.mocked(renderer.clear).mock.calls.filter(([ctx]) => ctx === m.refs.canvasRef.current!.getContext('2d'));
        return { x: m.game.pucks[0].x, draws: draws.length };
      };

      beforeEach(() => {
        const ctx = {} as CanvasRenderingContext2D;
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
      });

      it.each([30, 120, 144])('%iHz の画面でも、1秒でパックの進む距離は 60Hz と同じ', hz => {
        const standard = runOneSecond(60).x;
        expect(standard).toBeGreaterThan(300);
        // 1回の刻み（約4px）を超えてずれない
        expect(Math.abs(runOneSecond(hz).x - standard)).toBeLessThan(4.1);
      });

      /** 指定した更新回数の画面で、条件を満たすまでの時間（ms）を測る */
      const measureUntil = (hz: number, prepare: (g: GameState) => void, isDone: (g: GameState) => boolean) => {
        const m = startMatch({ prepare });
        for (let i = 0; i <= hz * 2; i++) {
          if (isDone(m.game)) return (i * 1000) / hz;
          refresh(1000 / hz);
        }
        throw new Error('2秒たっても条件を満たさない');
      };

      it.each([30, 120, 144])('%iHz の画面でも、強打で止まってから飛んでいくまでの時間が 60Hz と同じ', hz => {
        const measure = (rate: number) => measureUntil(rate, g => {
          Object.assign(g.player, { x: 300, y: 900, vx: 0, vy: -20 });
          g.pucks = [entityFactory.createPuck(300, 845, 0, 5)];
        }, g => g.pucks[0].y < 640);
        // 更新のタイミングのずれ（最大で1回の更新と1回の刻み）だけを許す
        expect(Math.abs(measure(hz) - measure(60))).toBeLessThanOrEqual(1000 / Math.min(hz, 60) + 1);
      });

      it.each([30, 120, 144])('%iHz の画面でも、ゴールのスローモーションでパックの進む距離が 60Hz と同じ', hz => {
        const measure = (rate: number) => {
          let last = 0;
          measureUntil(rate, g => {
            g.pucks = [puckAtTopGoal()];
            // 相手のマレットが触れて、パックの速さが変わらないようにする
            g.cpu.x = 60;
          }, g => {
            last = g.goalEffect?.pucks?.[0].y ?? last;
            return g.goalEffect?.isBurstDone === true;
          });
          return last;
        };
        // 24回分（約400ms）の動きのうち、1回分（1.5px）までのずれを許す
        expect(Math.abs(measure(hz) - measure(60))).toBeLessThan(1.6);
      });

      it('30Hz の画面では、まとめて2回進めても描くのは1回だけ', () => {
        expect(runOneSecond(30).draws).toBe(31);
      });

      it('長く止まったあとは、4回分までしか進めない', () => {
        const m = startMatch({ prepare: g => { g.pucks = [entityFactory.createPuck(100, H / 2, 4, 0)]; } });
        m.frame(16);
        const before = m.game.pucks[0].x;
        rafTime += 60_000;
        m.frame(60_000);
        expect(m.game.pucks[0].x - before).toBeGreaterThan(12);
        expect(m.game.pucks[0].x - before).toBeLessThan(17);
      });

      it('120Hz の画面では、試合を進めない回にもマレットを入力の位置に描く', () => {
        const target = { current: null as { x: number; y: number } | null };
        const m = startMatch({ prepare: (_g, refs) => { refs.playerTargetRef = target; } });
        m.frame(16);
        const { x, y } = m.game.player;
        const drawn: number[] = [];
        jest.mocked(renderer.drawMallet).mockImplementation((_ctx, mallet) => {
          if (mallet === m.game.player) drawn.push(mallet.x);
        });
        target.current = { x: x + 50, y };
        const callback = rafCallback;
        callback?.((rafTime += 1000 / 120));
        // 絵だけを先に動かし、試合の状態と入力は次に進めるときまで残す
        expect(drawn).toEqual([x + 50]);
        expect(m.game.player.x).toBe(x);
        expect(target.current).not.toBeNull();
        jest.mocked(renderer.drawMallet).mockReset();
      });
    });

    describe('試合ごとのルール', () => {
      const withRules = (rules: Partial<typeof CONSTANTS.RULES>) =>
        ({ constants: { ...CONSTANTS, RULES: { ...CONSTANTS.RULES, ...rules } } });

      it('パックの速さの倍率だけ、1フレームに進む距離が伸びる', () => {
        const m = startMatch({
          config: withRules({ PUCK_SPEED: 1.5 }),
          prepare: g => { g.pucks = [entityFactory.createPuck(W / 2, H / 2, 4, 0)]; },
        });
        m.frame(16);
        expect(m.game.pucks[0].x).toBeCloseTo(W / 2 + 6);
      });

      it('アイテムの上限が0なら、間隔を過ぎても出ない', () => {
        const m = startMatch({ config: withRules({ MAX_ITEMS: 0 }) });
        m.frame(CONSTANTS.TIMING.ITEM_SPAWN + 1);
        expect(m.game.items).toHaveLength(0);
      });

      it('マレットの倍率が、描画の大きさに反映される', () => {
        const m = startMatch({ config: withRules({ MALLET_SCALE: 1.4 }) });
        m.frame(16);
        expect(jest.mocked(renderer.drawMallet).mock.calls.map(c => c[5])).toEqual([1.4, 1.4]);
      });

      it('ステージの補正の条件（2点差など）が使われる', () => {
        const m = startMatch({
          config: { constants: { ...CONSTANTS, COMEBACK: { THRESHOLD: 2, MALLET_BONUS: 0.2, GOAL_REDUCTION: 0.1 } } },
          prepare: (_g, refs) => { refs.scoreRef.current = { p: 0, c: 2 }; },
        });
        m.frame(16);
        expect(jest.mocked(renderer.drawMallet).mock.calls.map(c => c[5])).toContain(1.2);
      });
    });

    describe('デイリーの特殊ルールと、通常の試合との差', () => {
      const startDaily = (names: ChallengeModifierName[], prepare?: (game: GameState) => void) => {
        const { field, constants } = createMatchRules({
          field: FIELDS[0], gameMode: 'free', modifiers: names.map(name => ({ name, description: '' })),
        });
        return startMatch({ field, config: { constants }, prepare });
      };
      /** 特殊ルールの試合と通常の試合で、同じ測り方をする */
      const compare = <T>(name: ChallengeModifierName, measure: (names: ChallengeModifierName[]) => T) =>
        ({ daily: measure([name]), normal: measure([]) });

      it('fastPuck: 同じパックが1フレームに1.4倍進む', () => {
        const { daily, normal } = compare('fastPuck', names => {
          const m = startDaily(names, g => { g.pucks = [entityFactory.createPuck(200, H / 2, 5, 0)]; });
          m.frame(16);
          return m.game.pucks[0].x - 200;
        });
        expect(daily / normal).toBeCloseTo(1.4);
      });

      it('smallGoal: 通常なら入る端のパックが、入らずに跳ね返る', () => {
        const { daily, normal } = compare('smallGoal', names => {
          const m = startDaily(names, g => {
            g.cpu.x = 60;
            g.pucks = [entityFactory.createPuck(W / 2 + 65, 40, 0, -8)];
          });
          for (let i = 0; i < 10; i++) m.frame(16);
          return m.refs.scoreRef.current.p;
        });
        expect({ daily, normal }).toEqual({ daily: 0, normal: 1 });
      });

      it('manyItems: 10秒で、通常より多くのアイテムが同時に出ている', () => {
        const { daily, normal } = compare('manyItems', names => {
          const m = startDaily(names);
          let most = 0;
          for (let i = 0; i < 10; i++) {
            // 出たアイテムを止めて、ゴールに入らないようにする
            for (const item of m.game.items) Object.assign(item, { x: 100, y: 500, vx: 0, vy: 0 });
            m.frame(1001);
            most = Math.max(most, m.game.items.length);
          }
          return most;
        });
        expect({ daily, normal }).toEqual({ daily: 4, normal: 1 });
      });

      it('bigMallet: 通常なら届かない距離のパックを打ち返す', () => {
        const { daily, normal } = compare('bigMallet', names => {
          const m = startDaily(names, g => { g.pucks = [entityFactory.createPuck(g.player.x + 75, g.player.y, 0, 1)]; });
          m.frame(16);
          return m.game.pucks[0].vx > 0;
        });
        expect({ daily, normal }).toEqual({ daily: true, normal: false });
      });

      it('noItems: 通常ならアイテムが出る時間を過ぎても、出ない', () => {
        const { daily, normal } = compare('noItems', names => {
          const m = startDaily(names);
          m.frame(CONSTANTS.TIMING.ITEM_SPAWN + 1);
          return m.game.items.length;
        });
        expect({ daily, normal }).toEqual({ daily: 0, normal: 1 });
      });
    });

    describe('ストーリーのステージごとの調整', () => {
      const startStage = (stageId: string, prepare?: (game: GameState, refs: GameLoopRefs) => void) => {
        const { field, constants } = createMatchRules({ field: FIELDS[0], gameMode: 'story', stageId });
        return startMatch({ field, config: { constants, gameMode: 'story' }, prepare });
      };

      it.each([['1-2', 4000], ['2-3', 3500]])('%s は %dms ごとにアイテムが出る', (stageId, interval) => {
        const m = startStage(stageId);
        m.frame(interval);
        expect(m.game.items).toHaveLength(0);
        m.frame(1);
        expect(m.game.items).toHaveLength(1);
      });

      it.each(['1-2', '2-3'])('%s は2点差で負けると、マレットが15%%大きく、ゴールが1割狭くなる', stageId => {
        const measure = (deficit: number) => {
          jest.mocked(renderer.drawMallet).mockClear();
          jest.mocked(renderer.drawField).mockClear();
          const m = startStage(stageId, (_g, refs) => { refs.scoreRef.current = { p: 0, c: deficit }; });
          m.frame(16);
          const goalSizeOf = jest.mocked(renderer.drawField).mock.lastCall![5]!;
          return { mallet: jest.mocked(renderer.drawMallet).mock.lastCall![5], goal: goalSizeOf('player') };
        };
        expect(measure(1)).toEqual({ mallet: 1, goal: 160 });
        const behind = measure(2);
        expect(behind.mallet).toBeCloseTo(1.15);
        expect(behind.goal).toBeCloseTo(144);
      });
    });

    describe('相手キャラの個性', () => {
      const withStyle = (style: Partial<AiPlayStyle>): Partial<GameLoopConfig> => {
        const { playStyle, ...preset } = AI_BEHAVIOR_PRESETS.normal;
        return { reducedMotion: true, aiConfig: { ...preset, playStyle: { ...playStyle!, ...style } } };
      };
      const of = (characterId: string): Partial<GameLoopConfig> =>
        ({ reducedMotion: true, aiConfig: buildFreeBattleAiConfig('normal', characterId) });
      const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
      /** ゴール方向（縦）から、左右へ開いた角度（度） */
      const openAngle = ({ vx, vy }: { vx: number; vy: number }) => (Math.atan2(Math.abs(vx), Math.abs(vy)) * 180) / Math.PI;

      /** 左右にずらして、止めた CPU のマレットへ打ち込み、跳ね返った向きを集める */
      const returnAngles = (config: Partial<GameLoopConfig>) => [-40, -25, -10, 10, 25, 40].map(offset => {
        const m = startMatch({
          config: { ...config, aiConfig: { ...config.aiConfig!, maxSpeed: 0 } },
          prepare: g => {
            Object.assign(g.cpu, { x: 300, y: 300 });
            g.pucks = [entityFactory.createPuck(300 + offset, 370, 0, -8)];
          },
        });
        for (let i = 0; i < 20 && m.game.pucks[0].vy < 0; i++) m.frame(16);
        const [puck] = m.game.pucks;
        expect(puck.vy).toBeGreaterThan(0);
        m.unmount();
        return openAngle(puck);
      });

      it('壁に当ててくるキャラは、直球のキャラより横へ開いた角度で打ち返す', () => {
        const straight = average(returnAngles(withStyle({ deflectionBias: -0.5 })));
        const neutral = average(returnAngles(withStyle({ deflectionBias: 0 })));
        const bounce = average(returnAngles(withStyle({ deflectionBias: 0.6 })));
        expect(neutral - straight).toBeGreaterThan(5);
        expect(bounce - neutral).toBeGreaterThan(5);
      });

      it('同じ難易度でも、カナタとタクマで打ち返す角度が違う', () => {
        expect(average(returnAngles(of('kanata')))).toBeGreaterThan(average(returnAngles(of('takuma'))) + 5);
      });

      it('CPU のマレットが動いて押し出したときも、癖の向きに傾く', () => {
        const push = (deflectionBias: number) => {
          const m = startMatch({
            config: { ...withStyle({ deflectionBias }) },
            prepare: g => {
              // 右下へ動いてきたマレットが、パックに食い込んでいる
              Object.assign(g.cpu, { x: 200, y: 200 });
              g.cpuTarget = { x: 260, y: 300 };
              g.pucks = [entityFactory.createPuck(215, 230, 0, -1)];
            },
          });
          m.frame(16);
          return openAngle(m.game.pucks[0]);
        };
        expect(push(0.6)).toBeGreaterThan(push(-0.5) + 5);
      });

      it('人が動かすマレットは、打ち返す向きが変わらない', () => {
        const hitBack = (config: Partial<GameLoopConfig>) => {
          const m = startMatch({
            config,
            prepare: g => { g.pucks = [entityFactory.createPuck(g.player.x + 30, g.player.y - 60, 0, 5)]; },
          });
          m.frame(16);
          expect(m.refs.statsRef.current.playerHits).toBe(1);
          return openAngle(m.game.pucks[0]);
        };
        expect(hitBack(of('kanata'))).toBe(hitBack(of('takuma')));
      });

      /** パックの向きを変えてから、CPU の目標が変わるまでのフレーム数 */
      const framesToReact = (reactionDelay: number) => {
        const m = startMatch({
          config: withStyle({ reactionDelay }),
          prepare: g => { g.pucks = [entityFactory.createPuck(200, 600, 3, -3)]; },
        });
        for (let i = 0; i < 5; i++) m.frame(16);
        m.game.pucks[0].vx *= -1;
        const { cpuTarget } = m.game;
        for (let frames = 1; frames <= 60; frames++) {
          m.frame(16);
          if (m.game.cpuTarget !== cpuTarget) return frames;
        }
        return Infinity;
      };

      it('反応の速いキャラほど、パックの向きが変わってから早く目標を変える', () => {
        expect(framesToReact(30)).toBe(2);
        expect(framesToReact(200)).toBe(13);
      });

      it('向きが変わらない間は、反応の遅いキャラも毎フレーム追う', () => {
        const m = startMatch({
          config: withStyle({ reactionDelay: 200 }),
          prepare: g => { g.pucks = [entityFactory.createPuck(200, 600, 3, -3)]; },
        });
        m.frame(16);
        const first = m.game.cpuTarget;
        m.frame(16);
        expect(m.game.cpuTarget).not.toBe(first);
      });

      it.each([
        ['先頭のパックが離れていくとき', entityFactory.createPuck(520, 900, 0, 4)],
        ['先頭のパックが遠くからゆっくり来るとき', entityFactory.createPuck(520, 640, 0, -1)],
      ])('%sも、ゴールに迫る別のパックを止めに行く', (_label, first) => {
        const m = startMatch({
          config: { ...withStyle({}), aiConfig: AI_BEHAVIOR_PRESETS.hard },
          prepare: g => {
            g.cpu.x = 420;
            g.pucks = [{ ...first }, entityFactory.createPuck(300, 560, 0, -5)];
          },
        });
        for (let i = 0; i < 120 && m.refs.statsRef.current.cpuHits === 0; i++) m.frame(16);
        expect(m.refs.statsRef.current.cpuHits).toBe(1);
        expect(m.refs.scoreRef.current).toEqual({ p: 0, c: 0 });
      });

      it('CPU が Hide を取ると、CPU の打ったパックが見えなくなり、回数が減る', () => {
        const m = startMatch({
          config: withStyle({}),
          prepare: g => {
            const hide = ITEMS.find(i => i.id === 'invisible')!;
            g.items = [{ ...entityFactory.createItem(Math.random, hide, true), x: W / 2, y: 4, vx: 0, vy: -1 }];
            g.cpu.x = 200;
            g.pucks = [entityFactory.createPuck(200, 170, 0, -6)];
          },
        });
        for (let i = 0; i < 40 && m.refs.statsRef.current.cpuHits === 0; i++) m.frame(16);
        expect(m.game.pucks[0].visible).toBe(false);
        expect(m.game.effects.cpu.invisible).toBe(4);
        // 相手が Hide を持っていることが、マレットの光で分かる
        const cpuDraws = jest.mocked(renderer.drawMallet).mock.calls.filter(c => c[1].y < H / 2);
        expect(cpuDraws.at(-1)?.[3]).toBe(true);
        for (let i = 0; i < 25; i++) m.frame(16);
        expect(m.game.pucks[0].visible).toBe(true);
      });
    });

    describe('壊せる障害物', () => {
      // Bastion の中央の障害物（300, 560）に下から当てる（傷つくほど当たる半径が小さくなる）
      const hitObstacle = (hp: number) => startMatch({
        field: fieldOf('bastion'),
        prepare: g => {
          g.obstacleStates[3].hp = hp;
          g.pucks = [entityFactory.createPuck(300, 600, 0, -5)];
        },
      });

      it('当たると耐久が1減る', () => {
        const m = hitObstacle(3);
        m.frame(16);
        expect(m.game.obstacleStates[3]).toMatchObject({ hp: 2, destroyed: false });
        expect(m.sound.wall).toHaveBeenCalled();
      });

      it('耐久が無くなると壊れて破片が飛び、5秒で戻る', () => {
        const m = hitObstacle(1);
        m.frame(16);
        expect(m.game.obstacleStates[3]).toMatchObject({ hp: 0, destroyed: true });
        expect(m.game.particles).toHaveLength(12);
        m.game.pucks = [entityFactory.createPuck(100, 700, 0, 2)];
        m.frame(4999);
        expect(m.game.obstacleStates[3].destroyed).toBe(true);
        m.frame(1);
        expect(m.game.obstacleStates[3]).toMatchObject({ hp: 3, destroyed: false });
      });
    });

    describe('物を「通す／止める」の合図', () => {
      const withItem = (y: number, vy: number, fever = false) => startMatch({
        prepare: g => {
          Object.assign(g.player, { x: 100 });
          g.pucks = [entityFactory.createPuck(100, 600, 0, 0)];
          g.items = [{ ...entityFactory.createItem(Math.random, ITEMS[0], true), x: W / 2, y, vx: 0, vy }];
          g.fever.active = fever;
        },
      });
      const cues = () => jest.mocked(renderer.drawItemCue).mock.calls.map(c => c[1]);
      const strengths = () => jest.mocked(renderer.drawItemCue).mock.calls.map(c => c[4].strength);

      beforeEach(() => localStorage.clear());

      it('自陣へ入った物は自分のゴールを物の色で、相手へ向かう物は相手のゴールを警告の色で光らせる', () => {
        withItem(H * 0.7, 2).frame(16);
        withItem(H * 0.3, -2).frame(16);
        expect(cues()).toMatchObject([
          { side: 'player', kind: 'receive', color: ITEMS[0].color },
          { side: 'cpu', kind: 'warn' },
        ]);
      });

      it('FEVER 中は弱く光らせる', () => {
        withItem(H * 0.7, 2).frame(16);
        withItem(H * 0.7, 2, true).frame(16);
        expect(strengths()[1]).toBeLessThan(strengths()[0]);
      });

      it('得点の演出中は光らせない', () => {
        const m = withItem(H * 0.7, 2);
        m.game.pucks = [puckAtBottomGoal()];
        m.frame(16);
        jest.clearAllMocks();
        m.frame(16);
        expect(renderer.drawItemCue).not.toHaveBeenCalled();
      });

      const hints = () => jest.mocked(renderer.drawItemHint).mock.calls.length;

      it('受け取り方の一言は、初めて自陣へ物が来たときだけ約3秒出し、次の試合では出さない', () => {
        const m = withItem(H * 0.6, 0.1);
        for (let i = 0; i < 200; i++) m.frame();
        expect(hints()).toBe(179);
        withItem(H * 0.6, 0.1).frame();
        expect(hints()).toBe(179);
      });

      it('すぐに打ち返されて読めなかったときは、次に来た物でもう一度出す', () => {
        const m = withItem(H * 0.6, 0.1);
        for (let i = 0; i < 20; i++) m.frame();
        expect(hints()).toBe(20);
        m.game.items[0].vy = -2;
        m.frame();
        expect(hints()).toBe(20);
        withItem(H * 0.6, 0.1).frame();
        expect(hints()).toBe(21);
      });
    });

    describe('アイテムとフィーバー', () => {
      it.each([
        ['player', H - 4, 1, 'playerItemsCollected'],
        ['cpu', 4, -1, 'cpuItemsCollected'],
      ] as const)('アイテムが %s 側のゴールに入ると、その側に効果が付く', (side, y, vy, counter) => {
        const m = startMatch({
          prepare: g => {
            const shield = ITEMS.find(i => i.id === 'shield')!;
            g.items = [{ ...entityFactory.createItem(Math.random, shield, true), x: W / 2, y, vx: 0, vy }];
          },
        });
        m.frame(16);
        expect(m.game.effects[side].shield).toBe(true);
        expect(m.game.items).toHaveLength(0);
        expect(m.sound.item).toHaveBeenCalledTimes(1);
        expect(m.refs.statsRef.current[counter]).toBe(1);
        // 種類を残すのはプレイヤーが取ったときだけ（実績「アイテムコレクター」の材料）
        expect(m.refs.statsRef.current.playerItemTypes).toEqual(side === 'player' ? ['shield'] : []);
      });

      it('アイテムは出現間隔を過ぎると出る', () => {
        const m = startMatch();
        m.frame(CONSTANTS.TIMING.ITEM_SPAWN);
        expect(m.game.items).toHaveLength(0);
        m.frame(1);
        expect(m.game.items).toHaveLength(1);
      });

      it('渡されたアイテムの中からだけ出す', () => {
        const itemPool = ITEMS.filter(i => i.id === 'big');
        const m = startMatch({ config: { itemPool } });
        m.frame(CONSTANTS.TIMING.ITEM_SPAWN + 1);
        expect(m.game.items.map(i => i.id)).toEqual(['big']);
      });

      it('15秒得点が無いとフィーバーになり、パックが増えて BGM が速くなる', () => {
        const m = startMatch({ config: { bgmEnabled: true } });
        m.frame(CONSTANTS.TIMING.FEVER_TRIGGER - 1);
        expect(m.game.fever.active).toBe(false);
        m.frame(1);
        expect(m.game.fever.active).toBe(true);
        expect(m.game.pucks).toHaveLength(2);
        expect(m.sound.bgmSetTempo).toHaveBeenCalledWith(1.3);
      });
    });
  });
});
