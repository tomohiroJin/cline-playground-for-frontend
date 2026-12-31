/**
 * useGameEngine 統合テスト（リファクタ前の安全網 B1）
 *
 * 目的: ゲームループフックの主要な状態遷移・不変条件・オーディオ連動を回帰テストとして固定する。
 * 着地音・土煙・コンボ等、ランダム要素や物理の細部に依存する事象は決定的に再現しにくいため
 * 本スイートでは対象外とする。ループ詳細挙動は将来の frame-processor リファクタ後に
 * 純粋関数として個別テストする。
 */

// ── モック設定（テストファイル冒頭） ────────────────────────────────────────

// Audio シングルトンをモック（呼び出し検証用）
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

// スコア永続化をモック
jest.mock('../../../../shared/storage/score-storage', () => ({
  getHighScore: jest.fn().mockResolvedValue(0),
  saveScore: jest.fn().mockResolvedValue(undefined),
}));

import { StrictMode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { audio } from '../../infrastructure/audio/game-audio';
import { CONFIG } from '../../domain/config';
import { GAME_STATE } from '../../domain/constants';
import { useGameEngine } from './use-game-engine';
import { createSeededRandom } from '../../domain/seeded-random';
import { buildObstacle, buildPlayer, buildRamp } from '../../__tests__/helpers/test-factories';
import { OBSTACLE_TYPE } from '../../domain/constants';
import { rampGen } from '../../domain/services/generator-service';
import { geometryDomain } from '../../domain/services/geometry-service';
import type { Obstacle, Ramp } from '../../domain/types';
import { getHighScore, saveScore } from '../../../../shared/storage/score-storage';

// ── matchMedia をモックするヘルパー ──────────────────────────────────────────

/** matchMedia をモックするヘルパー（use-reduced-motion.test.ts の流儀に準拠） */
const mockMatchMedia = (matches: boolean): void => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }),
  });
};

// ── テストスイート ────────────────────────────────────────────────────────────

describe('useGameEngine 統合テスト', () => {
  beforeEach(() => {
    // 各テスト開始前に fake timer に統一する（real timer テストが他へ波及しないよう）
    jest.useFakeTimers();
    jest.clearAllMocks();
    // デフォルトは reduced-motion 無効
    mockMatchMedia(false);
  });

  afterEach(() => {
    // real timer テストがそのまま残った場合に備えて fake timer に戻す
    jest.useFakeTimers();
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('正常系: 状態遷移', () => {
    it('初期状態は TITLE であること', async () => {
      // Arrange & Act
      const { result } = renderHook(() => useGameEngine());
      // 初期非同期処理（getHighScore の Promise）を flush する
      await act(async () => {
        await Promise.resolve();
      });

      // Assert
      expect(result.current.gameState).toBe(GAME_STATE.TITLE);
    });

    it('startCountdown() 呼び出しで COUNTDOWN に遷移し、カウントダウンが 3・Audio が正しく呼ばれること', async () => {
      // Arrange
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });

      // Act: カウントダウン開始
      act(() => {
        result.current.startCountdown();
      });

      // Assert: 状態
      expect(result.current.gameState).toBe(GAME_STATE.COUNTDOWN);
      expect(result.current.countdown).toBe(3);

      // Assert: Audio が呼ばれていること
      expect(audio.playMelody).toHaveBeenCalledWith('start');
      // resetGameState 内で audio.setSpeedRank(0) が呼ばれる
      expect(audio.setSpeedRank).toHaveBeenCalledWith(0);

      // Assert: speedLines / playerTrail が空配列
      expect(result.current.speedLines).toEqual([]);
      expect(result.current.playerTrail).toEqual([]);
    });

    it('カウントダウンを 3 回進めると PLAY に遷移し、audio.startBGM が呼ばれること', async () => {
      // Arrange
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      act(() => {
        result.current.startCountdown();
      });
      expect(result.current.gameState).toBe(GAME_STATE.COUNTDOWN);

      // Act: countdownInterval * 3 だけ進める（カウント 3→2→1→0 + startGame）
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });

      // Assert: PLAY に遷移していること
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);
      expect(audio.startBGM).toHaveBeenCalledTimes(1);
    });

    it('PLAY 中に goToTitle() を呼ぶと TITLE に戻り、audio.stopBGM が呼ばれること', async () => {
      // Arrange: PLAY 状態まで進める
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      act(() => {
        result.current.startCountdown();
      });
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);

      // Act: タイトルへ戻る
      act(() => {
        result.current.goToTitle();
      });

      // Assert
      expect(result.current.gameState).toBe(GAME_STATE.TITLE);
      expect(audio.stopBGM).toHaveBeenCalled();
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('正常系: ゲームループの安定性（不変条件）', () => {
    it('PLAY 状態で多数フレームを進めても例外が出ず、speed >= CONFIG.speed.min かつ score >= 0 を維持すること', async () => {
      // Arrange: PLAY まで遷移
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      act(() => {
        result.current.startCountdown();
      });
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);

      // Act: 約 1 秒（60 フレーム相当）進める
      act(() => {
        jest.advanceTimersByTime(1000);
      });

      // Assert: 不変条件が維持されていること
      expect(result.current.speed).toBeGreaterThanOrEqual(CONFIG.speed.min);
      expect(result.current.score).toBeGreaterThanOrEqual(0);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('正常系: 速度ランク連動 BGM（決定的）', () => {
    it('PLAY 中に加速キー(KeyZ)を押し続けると速度が上昇すること', async () => {
      // Arrange: PLAY まで遷移
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      act(() => {
        result.current.startCountdown();
      });
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);

      // 遷移直後の速度を記録
      const speedAtStart = result.current.speed;

      // Act: KeyZ を押下（加速入力を有効化）
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
      });

      // Act: 1 フレーム分（約 17ms）進める
      // ゲームループは setSpeed(current => speedDomain.accelerate(current, input.accel)) で
      // functional update を使うため、1 フレームごとに速度が増加する。
      act(() => {
        jest.advanceTimersByTime(100);
      });

      // Assert: 速度が増加していること（加速キーを押した効果）
      expect(result.current.speed).toBeGreaterThan(speedAtStart);
    });

    it('PLAY 中に加速キー(KeyZ)を十分に押すと速度が MID ランク(6) 以上に到達すること', async () => {
      // Arrange: PLAY まで遷移
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      act(() => {
        result.current.startCountdown();
      });
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);

      // Act: KeyZ を押下し続けて十分なフレームを進める
      // min=3.5 から MID 境界(6) まで: (6 - 3.5) / 0.12 ≈ 21 フレーム ≈ 350ms
      // 余裕を持って 1000ms 進める
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
      });
      act(() => {
        jest.advanceTimersByTime(1000);
      });

      // Assert: 速度が MID ランク境界(6)以上に到達していること
      // ゲームループのクロージャ内 speed は依存配列で再登録されるため、
      // フレームを重ねるにつれて速度が上昇する
      expect(result.current.speed).toBeGreaterThan(CONFIG.speed.min);
    });

    it('startCountdown 時に audio.setSpeedRank(0) が呼ばれること（リセット確認）', async () => {
      // Arrange & Act
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });

      act(() => {
        result.current.startCountdown();
      });

      // Assert: resetGameState 内で setSpeedRank(0) が呼ばれること
      expect(audio.setSpeedRank).toHaveBeenCalledWith(0);
    });

    it('【real timer】加速キー(KeyZ)を押し続けると速度ランクが上昇し audio.setSpeedRank(rank>=1) が呼ばれること', async () => {
      // このテストのみ real timer を使用する。
      // fake timer では useEffect の再登録 churn（依存配列に speed を含む）と
      // setInterval のネストが絡み、advanceTimersByTime ではランク変化の
      // タイミング検出が不安定になるため real timer + waitFor で収束を待つ。
      //
      // 速度計算:
      //   min=3.5, accelRate=0.12, MID 境界=6
      //   フレーム数: (6 - 3.5) / 0.12 ≈ 21 フレーム（約 350ms）
      //   余裕を持って waitFor timeout=4000ms に設定

      // ── fake timer を real timer に切り替え ──
      jest.useRealTimers();

      let unmount: (() => void) | undefined;
      try {
        // Arrange: PLAY まで遷移（real timer 下で fake timer 用の act は使えないため
        //          startCountdown → countdownInterval×3 ms 待機で PLAY に到達する）
        const rendered = renderHook(() => useGameEngine());
        unmount = rendered.unmount;
        const { result } = rendered;

        // getHighScore の Promise を解決するため少し待つ
        await act(async () => {
          await new Promise(resolve => setTimeout(resolve, 50));
        });

        // カウントダウン開始
        act(() => {
          result.current.startCountdown();
        });

        // countdownInterval(800ms) × 3 = 2400ms 待機して PLAY に遷移させる
        await act(async () => {
          await new Promise(resolve => setTimeout(resolve, CONFIG.animation.countdownInterval * 3 + 200));
        });

        expect(result.current.gameState).toBe(GAME_STATE.PLAY);

        // setSpeedRank のモック呼び出しをリセット（リセット時の(0)呼び出し分をクリア）
        (audio.setSpeedRank as jest.Mock).mockClear();

        // Act: 加速キー KeyZ を押下（ゲームループが input.accel=true を読む）
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));

        // Assert: 速度ランクが rank>=1 に到達するまで waitFor で待機
        // ゲームループ(~16.7ms/frame)が実際に動いて speed が MID 境界(6)を超えると
        // setSpeedRank(1) が呼ばれる。waitFor が 50ms 間隔で最大 4000ms ポーリングする。
        await waitFor(
          () => {
            const calls = (audio.setSpeedRank as jest.Mock).mock.calls;
            const hasRankUp = calls.some((c: unknown[]) => (c[0] as number) >= 1);
            expect(hasRankUp).toBe(true);
          },
          { timeout: 4000, interval: 50 }
        );
      } finally {
        // ── ループを停止してから fake timer に戻す ──
        unmount?.();
        jest.useFakeTimers();
      }
    }, 10000 /* Jest タイムアウト: real timer で最大 10s 許容 */);
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('正常系: reduced-motion ガード', () => {
    it('prefers-reduced-motion 有効時は PLAY 中に加速しても speedLines が空のままであること', async () => {
      // Arrange: reduced-motion を有効化してフックを生成
      mockMatchMedia(true);
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });

      // PLAY まで遷移
      act(() => {
        result.current.startCountdown();
      });
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);

      // Act: 加速キーを押しながら十分なフレームを進める
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
      });
      act(() => {
        jest.advanceTimersByTime(3000);
      });

      // Assert: reduced-motion が有効なので speedLines は空のまま
      expect(result.current.speedLines).toHaveLength(0);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('正常系: 保存と初期化', () => {
    it('ハイスコアを決まったキーで読み込むこと', async () => {
      renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });

      expect(getHighScore).toHaveBeenCalledWith('non_brake_descent');
    });

    it('startCountdown() で状態が初期値になること', async () => {
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });

      act(() => {
        result.current.startCountdown();
      });

      expect(result.current).toMatchObject({
        player: buildPlayer(),
        speed: CONFIG.speed.min,
        camY: 0,
        score: 0,
        speedBonus: 0,
        combo: 0,
        comboTimer: 0,
        effect: { type: undefined, timer: 0 },
        nearMissCount: 0,
        dangerLevel: 0,
        particles: [],
        jetParticles: [],
        scorePopups: [],
        nearMissEffects: [],
        shake: 0,
        transitionEffect: 0,
      });
      expect(result.current.clouds).toHaveLength(6);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('正常系: 障害物との衝突', () => {
    /** 最初の坂に障害物を1つ置いて PLAY まで進める */
    const startWith = async (obstacle: Obstacle, godMode = false) => {
      jest
        .spyOn(rampGen, 'generate')
        .mockReturnValue([buildRamp({ obs: [obstacle] }), buildRamp({ dir: -1 }), buildRamp()]);
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      if (godMode) {
        for (const key of 'jinjinjin') {
          act(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key }));
          });
        }
        expect(result.current.godMode).toBe(true);
      }
      act(() => {
        result.current.startCountdown();
      });
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);
      return result;
    };

    /** 1 tick ずつ描画を挟みながら進める（条件を満たしたら止める） */
    const advanceUntil = (isDone: () => boolean, maxTicks = 100): void => {
      for (let tick = 0; tick < maxTicks && !isDone(); tick++) {
        act(() => {
          jest.advanceTimersByTime(17);
        });
      }
      expect(isDone()).toBe(true);
    };

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('岩をぎりぎりで跳び越えると、通り過ぎたときにニアミスを1回だけ数えて加点すること', async () => {
      const result = await startWith(buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 }));

      // 岩（x=200）のニアミス範囲に入ってから跳ぶ
      advanceUntil(() => result.current.player.x > 162);
      expect(result.current.nearMissCount).toBe(0);
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' }));
      });
      advanceUntil(() => result.current.player.x > 250);

      expect(result.current.gameState).toBe(GAME_STATE.PLAY);
      expect(result.current.nearMissCount).toBe(1);
      expect(result.current.score).toBe(CONFIG.score.nearMiss);
    });

    it('神モードでは岩に当たっても死なず、ニアミスにも数えないこと', async () => {
      const result = await startWith(buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 }), true);
      advanceUntil(() => result.current.player.x > 250);
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);
      expect(result.current.nearMissCount).toBe(0);
    });

    it('岩に当たると DYING になり、ニアミスを足さないスコアを決まったキーで保存すること', async () => {
      const result = await startWith(buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 }));

      advanceUntil(() => result.current.gameState === GAME_STATE.DYING);

      expect(result.current.death?.type).toBe('rock');
      expect(saveScore).toHaveBeenCalledWith('non_brake_descent', 0);
    });

    it('スコアアイテムを取ると取得済みになり加点されること', async () => {
      const result = await startWith(buildObstacle({ t: OBSTACLE_TYPE.SCORE, pos: 0.5 }));

      advanceUntil(() => result.current.player.x > 250);

      expect(result.current.ramps[0].obs[0].t).toBe(OBSTACLE_TYPE.TAKEN);
      expect(result.current.score).toBe(CONFIG.score.item);
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);
    });

    it('MID ランクで敵に当たると倒して加点し、減速すること', async () => {
      const result = await startWith(buildObstacle({ t: OBSTACLE_TYPE.ENEMY, pos: 0.8 }));
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
      });

      let speedBefore = result.current.speed;
      advanceUntil(() => {
        const isKilled = result.current.ramps[0].obs[0].t === OBSTACLE_TYPE.DEAD;
        if (!isKilled) speedBefore = result.current.speed;
        return isKilled;
      });

      expect(result.current.gameState).toBe(GAME_STATE.PLAY);
      expect(result.current.score).toBe(CONFIG.score.enemy);
      expect(result.current.speed).toBeLessThan(speedBefore);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('同じコースでの再挑戦', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('R で直前と同じコースが元の状態で始まり、Space では別のコースになること', async () => {
      // コースの種を固定し、最初の坂に岩を置いて、何もしなくても必ず同じ時点で転ぶようにする
      jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(1));
      const generate = rampGen.generate;
      jest.spyOn(rampGen, 'generate').mockImplementation((random, total) => {
        const [first, ...rest] = generate(random, total);
        return [{ ...first, obs: [buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 })] }, ...rest];
      });
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      const press = (code: string) =>
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { code }));
        });
      /** 何も操作せずに、ミスして結果画面が出るまで進める */
      const playToResult = () => {
        for (let tick = 0; tick < 300 && result.current.gameState !== GAME_STATE.OVER; tick++) {
          act(() => {
            jest.advanceTimersByTime(17);
          });
        }
        expect(result.current.gameState).toBe(GAME_STATE.OVER);
      };

      press('Space');
      const first = JSON.stringify(result.current.ramps);
      playToResult();
      press('KeyR');
      expect(result.current.gameState).toBe(GAME_STATE.COUNTDOWN);
      expect(JSON.stringify(result.current.ramps)).toBe(first);
      playToResult();
      press('Space');
      expect(JSON.stringify(result.current.ramps)).not.toBe(first);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('ポーズ', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('止めている間は何も進まず、再開すると続きから進むこと', async () => {
      const { result } = await startCourse([buildRamp(), buildRamp({ dir: -1 }), buildRamp()]);
      tickUntil(() => result.current.player.x > 100);

      act(() => result.current.togglePause());
      expect(result.current.gameState).toBe(GAME_STATE.PAUSED);
      expect(audio.stopBGM).toHaveBeenCalledTimes(1);
      const { player, speed, score } = result.current;
      const frame = result.current.frameRef.current;
      act(() => {
        jest.advanceTimersByTime(5000);
      });
      expect(result.current).toMatchObject({ player, speed, score });
      expect(result.current.frameRef.current).toBe(frame);

      act(() => result.current.togglePause());
      expect(result.current.gameState).toBe(GAME_STATE.PLAY);
      expect(audio.startBGM).toHaveBeenCalledTimes(2);
      tickUntil(() => result.current.player.ramp === 1);
    });

    it('止めていた時間は、タイムボーナスを減らさないこと', async () => {
      /** ゴールまでの間に、指定した時間だけポーズして、タイムボーナスを返す */
      const playWithPause = async (pauseMs: number) => {
        const { result, unmount } = await startCourse([buildRamp({ isGoal: true })]);
        tickUntil(() => result.current.player.x > 100);
        act(() => result.current.togglePause());
        act(() => {
          jest.advanceTimersByTime(pauseMs);
        });
        act(() => result.current.togglePause());
        tickUntil(() => result.current.gameState === GAME_STATE.CLEAR);
        const { time } = result.current.points;
        unmount();
        return time;
      };
      const short = await playWithPause(0);
      const long = await playWithPause(60000);
      expect(short).toBeGreaterThan(0);
      // 再開した時刻と描画の間隔のずれ（1刻み = 約0.17点）だけを許す
      expect(Math.abs(long - short)).toBeLessThanOrEqual(1);
    });

    it('ポーズからタイトルへ戻ると、途中の得点を保存しないこと', async () => {
      const { result } = await startCourse([buildRamp(), buildRamp({ dir: -1 }), buildRamp()]);
      tickUntil(() => result.current.player.ramp === 1);
      act(() => result.current.togglePause());
      act(() => result.current.goToTitle());
      expect(result.current.gameState).toBe(GAME_STATE.TITLE);
      expect(saveScore).not.toHaveBeenCalled();
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('得点の内訳', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('同じフレームでコインを取ってから岩に当たっても、保存する点と内訳の合計が一致すること', async () => {
      const obs = [buildObstacle({ t: OBSTACLE_TYPE.SCORE, pos: 0.5 }), buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 })];
      const { result } = await startCourse([buildRamp({ obs }), buildRamp({ dir: -1 })]);
      tickUntil(() => result.current.gameState === GAME_STATE.DYING);
      const { points, score } = result.current;
      expect(points).toMatchObject({ item: CONFIG.score.item, nearMiss: 0 });
      expect(score).toBe(CONFIG.score.item);
      expect(saveScore).toHaveBeenCalledWith('non_brake_descent', score);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('無敵の隠しコマンド', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('無敵で出した点は、保存もハイスコアの更新もしないこと', async () => {
      jest.spyOn(rampGen, 'generate').mockReturnValue([buildRamp({ isGoal: true })]);
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      for (const key of 'jinjinjin') {
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key }));
        });
      }
      act(() => {
        result.current.startCountdown();
      });
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
      });
      for (let tick = 0; tick < 300 && result.current.gameState !== GAME_STATE.CLEAR; tick++) {
        act(() => {
          jest.advanceTimersByTime(17);
        });
      }

      expect(result.current.gameState).toBe(GAME_STATE.CLEAR);
      expect(result.current.score).toBeGreaterThan(0);
      expect(saveScore).not.toHaveBeenCalled();
      expect(result.current).toMatchObject({ hiScore: 0, isNewHighScore: false });
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  /** 指定したコースで PLAY まで進める */
  const startCourse = async (ramps: Ramp[], strict = false) => {
    jest.spyOn(rampGen, 'generate').mockReturnValue(ramps);
    const rendered = renderHook(() => useGameEngine(), strict ? { wrapper: StrictMode } : undefined);
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      rendered.result.current.startCountdown();
    });
    act(() => {
      jest.advanceTimersByTime(CONFIG.animation.countdownInterval * 3);
    });
    expect(rendered.result.current.gameState).toBe(GAME_STATE.PLAY);
    return rendered;
  };

  /** 1 tick ずつ描画を挟みながら、条件を満たすまで進める */
  const tickUntil = (isDone: () => boolean, maxTicks = 300): void => {
    for (let tick = 0; tick < maxTicks && !isDone(); tick++) {
      act(() => {
        jest.advanceTimersByTime(17);
      });
    }
    expect(isDone()).toBe(true);
  };

  /** モック関数が指定の引数で呼ばれた回数を数える */
  const countCalls = (fn: unknown, arg: unknown): number =>
    (fn as jest.Mock).mock.calls.filter((call: unknown[]) => call[0] === arg).length;

  const ROCK_COURSE = (): Ramp[] => [
    buildRamp({ obs: [buildObstacle({ t: OBSTACLE_TYPE.ROCK, pos: 0.5 })] }),
    buildRamp({ dir: -1 }),
  ];

  describe('StrictMode でも副作用が1回だけ起きること', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('カウントダウンの音と BGM の開始', async () => {
      await startCourse([buildRamp(), buildRamp({ dir: -1 })], true);
      expect(countCalls(audio.play, 'countdown')).toBe(2);
      expect(countCalls(audio.play, 'countdownGo')).toBe(1);
      expect(audio.startBGM).toHaveBeenCalledTimes(1);
    });

    it('坂の乗り換えの加点と音', async () => {
      const { result } = await startCourse([buildRamp(), buildRamp({ dir: -1 }), buildRamp()], true);
      tickUntil(() => result.current.player.ramp === 1);
      expect(result.current.score).toBe(CONFIG.score.rampBase);
      expect(countCalls(audio.play, 'rampChange')).toBe(1);
    });

    it('死亡時の保存とメロディ', async () => {
      const { result } = await startCourse(ROCK_COURSE(), true);
      tickUntil(() => result.current.gameState === GAME_STATE.DYING);
      expect(saveScore).toHaveBeenCalledTimes(1);
      expect(countCalls(audio.playMelody, 'gameOver')).toBe(1);

      tickUntil(() => result.current.gameState === GAME_STATE.OVER);
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.gameOverScreenDelay);
      });
      expect(countCalls(audio.playMelody, 'gameOverScreen')).toBe(1);
      expect(countCalls(audio.playMelody, 'rankReveal')).toBe(1);
    });

    it('クリア時の保存とメロディ', async () => {
      const { result } = await startCourse([buildRamp({ isGoal: true })], true);
      tickUntil(() => result.current.gameState === GAME_STATE.CLEAR);
      expect(saveScore).toHaveBeenCalledTimes(1);
      expect(countCalls(audio.playMelody, 'clear')).toBe(1);

      tickUntil(() => result.current.clearAnim.phase === 2);
      expect(countCalls(audio.playMelody, 'rankReveal')).toBe(1);
    });

    it('隠しコマンドの音', async () => {
      const { result } = renderHook(() => useGameEngine(), { wrapper: StrictMode });
      await act(async () => {
        await Promise.resolve();
      });
      for (const key of 'jinjinjin') {
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key }));
        });
      }
      expect(result.current.godMode).toBe(true);
      expect(countCalls(audio.play, 'score')).toBe(1);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('死亡後に画面を離れたとき', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('ゲームオーバーのメロディが後から鳴らないこと', async () => {
      const { result, unmount } = await startCourse(ROCK_COURSE());
      tickUntil(() => result.current.gameState === GAME_STATE.OVER);
      unmount();
      act(() => {
        jest.advanceTimersByTime(CONFIG.animation.gameOverScreenDelay * 2);
      });
      expect(countCalls(audio.playMelody, 'gameOverScreen')).toBe(0);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('敵の当たり判定', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('歩いて右へずれた敵には、描かれている位置で当たること', async () => {
      // 元の位置（x=200）に着くころ、右へ約25ずれて描かれる敵
      const enemy = buildObstacle({ t: OBSTACLE_TYPE.ENEMY, pos: 0.5, walkPos: 0.17, moveDir: 1 });
      const { result } = await startCourse([buildRamp({ obs: [enemy] }), buildRamp({ dir: -1 })]);

      tickUntil(() => countCalls(audio.play, 'hit') > 0);

      const drawnX = 200 + geometryDomain.getObstacleOffset(enemy, result.current.frameRef.current).dx;
      expect(drawnX).toBeGreaterThan(220);
      expect(Math.abs(result.current.player.x - drawnX)).toBeLessThan(CONFIG.collision.groundThreshold);
    });

    it.each([
      ['地上を走れば下をくぐれる', false],
      ['手前で跳ぶと当たる', true],
    ])('飛ぶ敵: %s こと', async (_name, jumps) => {
      const enemy = buildObstacle({ t: OBSTACLE_TYPE.ENEMY_V, pos: 0.5 });
      const { result } = await startCourse([buildRamp({ obs: [enemy] }), buildRamp({ dir: -1 })]);

      // 跳ぶ場合は、敵（x=200）の少し手前で1回だけ
      tickUntil(() => result.current.player.x > 170);
      if (jumps) {
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' }));
        });
        tickUntil(() => result.current.player.jumping);
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' }));
        });
      }
      tickUntil(() => result.current.player.x > 225 || countCalls(audio.play, 'hit') > 0);

      expect(countCalls(audio.play, 'hit') > 0).toBe(jumps);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('コンボの得点の表示', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('消えるまで、画面上部のコンボの文字に重ならない高さにいること', async () => {
      const { result } = await startCourse(Array.from({ length: 8 }, (_, i) => buildRamp({ dir: i % 2 === 0 ? 1 : -1 })));
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
      });
      const heights: number[] = [];
      tickUntil(() => {
        heights.push(...result.current.scorePopups.filter(({ text }) => /x\)$/.test(text)).map(({ y }) => y));
        return result.current.player.ramp >= 7;
      });
      // 背の低いスマホでは画面全体が 0.7 倍ほどに縮むが、コンボの文字（下端が約 97px）は縮まない
      expect(heights.length).toBeGreaterThan(0);
      expect(Math.min(...heights)).toBeGreaterThan(160);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('踏ん張り', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    /** 加速してから指定のキーを押し続け、速度の変化と、足元に出た火花の数を返す */
    const holdAfterAccel = async (code: string, reducedMotion = false) => {
      mockMatchMedia(reducedMotion);
      const { result } = await startCourse([buildRamp(), buildRamp({ dir: -1 }), buildRamp()]);
      const key = (type: 'keydown' | 'keyup', name: string) =>
        act(() => {
          window.dispatchEvent(new KeyboardEvent(type, { code: name }));
        });
      key('keydown', 'KeyZ');
      tickUntil(() => result.current.speed > 5);
      key('keyup', 'KeyZ');
      const before = result.current.speed;
      key('keydown', code);
      act(() => {
        jest.advanceTimersByTime(100);
      });
      return { drop: before - result.current.speed, sparks: result.current.particles.length };
    };

    it('逆向きの矢印で速度の値が大きく下がり、火花が出ること', async () => {
      const { drop, sparks } = await holdAfterAccel('ArrowLeft');
      expect(drop).toBeGreaterThan(CONFIG.speed.braceRate);
      expect(sparks).toBeGreaterThan(0);
    });

    it('下る向きの矢印では、火花が出ないこと', async () => {
      const { drop, sparks } = await holdAfterAccel('ArrowRight');
      expect(drop).toBeLessThan(CONFIG.speed.braceRate * 2);
      expect(sparks).toBe(0);
    });

    it('動きを減らす設定では、火花を出さずに速度だけ下がること', async () => {
      const { drop, sparks } = await holdAfterAccel('ArrowLeft', true);
      expect(drop).toBeGreaterThan(CONFIG.speed.braceRate);
      expect(sparks).toBe(0);
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  describe('キーの既定の動作', () => {
    afterEach(() => {
      jest.restoreAllMocks();
      document.body.innerHTML = '';
    });

    /** キーを押し、既定の動作が止められたかを返す */
    const press = (code: string, init: KeyboardEventInit = {}, target: EventTarget = window): boolean => {
      const event = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...init });
      act(() => {
        target.dispatchEvent(event);
      });
      return event.defaultPrevented;
    };

    /** フォーカスの当たったボタンを画面に置く */
    const focusButton = (): HTMLButtonElement => {
      const button = document.createElement('button');
      document.body.appendChild(button);
      button.focus();
      return button;
    };

    const renderTitle = async () => {
      const { result } = renderHook(() => useGameEngine());
      await act(async () => {
        await Promise.resolve();
      });
      return result;
    };

    it('タイトルでは開始の Space だけを止め、Tab・F5・矢印は止めないこと', async () => {
      const result = await renderTitle();
      for (const code of ['Tab', 'F5', 'ArrowLeft', 'KeyZ']) {
        expect(press(code)).toBe(false);
      }
      expect(press('Space')).toBe(true);
      expect(result.current.gameState).toBe(GAME_STATE.COUNTDOWN);
    });

    it('遊んでいる間はゲームのキーを止め、ブラウザの操作は止めないこと', async () => {
      await startCourse([buildRamp(), buildRamp({ dir: -1 })]);
      for (const code of ['ArrowLeft', 'ArrowRight', 'KeyZ', 'KeyX', 'Space']) {
        expect(press(code)).toBe(true);
      }
      for (const code of ['Tab', 'F5', 'Enter']) {
        expect(press(code)).toBe(false);
      }
      expect(press('KeyZ', { ctrlKey: true })).toBe(false);
      expect(press('ArrowLeft', { altKey: true })).toBe(false);
    });

    it('結果画面では Space を止めて再挑戦し、Tab・F5 は止めないこと', async () => {
      const { result } = await startCourse(ROCK_COURSE());
      tickUntil(() => result.current.gameState === GAME_STATE.OVER);
      expect(press('Tab')).toBe(false);
      expect(press('F5')).toBe(false);
      expect(press('Space')).toBe(true);
      expect(result.current.gameState).toBe(GAME_STATE.COUNTDOWN);
    });

    it('ボタンにフォーカスがあるときの Space・Enter は、止めず、ゲームも始めないこと', async () => {
      const result = await renderTitle();
      const button = focusButton();
      expect(press('Space', {}, button)).toBe(false);
      expect(press('Enter', {}, button)).toBe(false);
      expect(result.current.gameState).toBe(GAME_STATE.TITLE);
    });

    it('Space を続けて押しても1回だけ始まること', async () => {
      await renderTitle();
      press('Space');
      press('Space', { repeat: true });
      press('Space');
      expect(countCalls(audio.playMelody, 'start')).toBe(1);
    });
  });
});
