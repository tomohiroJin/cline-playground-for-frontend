/**
 * ゲームエンジンフック
 *
 * 遊びの状態とゲームループを持ち、画面のコンポーネントから分ける。
 * 入力は use-game-input、見た目だけの演出は use-visual-effects、画面ごとの時間の進行は use-screen-timers が受け持つ。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../../infrastructure/audio/game-audio';
import { CONFIG } from '../../domain/config';
import { EFFECT_TYPE, GAME_STATE, SPEED_RANK } from '../../domain/constants';
import { comboDomain } from '../../domain/services/combo-service';
import { dangerDomain } from '../../domain/services/danger-service';
import { physics } from '../../domain/services/physics-service';
import { scoringDomain } from '../../domain/services/scoring-service';
import { speedDomain } from '../../domain/services/speed-service';
import { mathUtils } from '../../domain/math-utils';
import { addPoints, calcFinalScore, calcPlayScore, createScoreBreakdown } from '../../domain/score-breakdown';
import type { ScoreBreakdown, ScoreKind } from '../../domain/score-breakdown';
import { createSeed, createSeededRandom } from '../../domain/seeded-random';
import { createPlayer } from '../../domain/entities/player';
import { rampGen } from '../../domain/services/generator-service';
import type {
  Building,
  ClearAnim,
  Cloud,
  DeathState,
  EffectState,
  GameStateValue,
  InputState,
  NearMissEffect,
  Particle,
  Player,
  Ramp,
  ScorePopup,
  TouchKeys,
} from '../../domain/types';
import { collidePlayer } from '../../application/game-loop/collide-player';
import { advanceClock, createGameClock, triggerHitstop, triggerSlowMo } from '../../application/game-loop/game-clock';
import { resolveMotionScale, scaleFrames } from '../../application/game-loop/motion-scale';
import { movePlayer } from '../../application/game-loop/move-player';
import { readInput } from '../../application/game-loop/read-input';
import { scoreRamp } from '../../application/game-loop/score-ramp';
import { useReducedMotion } from './use-reduced-motion';
import { useIsMobile } from './use-is-mobile';
import { useGameInput } from './use-game-input';
import { COUNTDOWN_START, useScreenTimers } from './use-screen-timers';
import { useVisualEffects } from './use-visual-effects';
import { getHighScore, saveScore } from '../../../../shared/storage/score-storage';
import type { SpeedLine } from '../../domain/services/speed-line-service';
import type { TrailSample } from '../../domain/services/trail-service';

const SCORE_KEY = 'non_brake_descent';
/** コンボの得点を出す高さと、浮き上がる速さ。画面上部の「x COMBO!」に重ならず、車体より上に収める */
const COMBO_POPUP = { y: 240, vy: -1 } as const;

/** ゲームエンジンフックの戻り値 */
export interface UseGameEngineResult {
  readonly gameState: GameStateValue;
  readonly hiScore: number;
  readonly isNewHighScore: boolean;
  readonly clearAnim: ClearAnim;
  readonly death: DeathState | undefined;
  readonly countdown: number;
  readonly ramps: readonly Ramp[];
  readonly godMode: boolean;
  readonly isMobile: boolean;
  readonly buildings: Building[];
  readonly player: Player;
  readonly speed: number;
  readonly camY: number;
  readonly score: number;
  /** 得点の内訳 */
  readonly points: ScoreBreakdown;
  readonly maxCombo: number;
  readonly effect: EffectState;
  readonly speedBonus: number;
  readonly combo: number;
  readonly comboTimer: number;
  readonly nearMissCount: number;
  readonly dangerLevel: number;
  readonly particles: Particle[];
  readonly jetParticles: Particle[];
  readonly scorePopups: ScorePopup[];
  readonly nearMissEffects: NearMissEffect[];
  readonly shake: number;
  readonly transitionEffect: number;
  readonly clouds: Cloud[];
  readonly frameRef: React.MutableRefObject<number>;
  readonly startCountdown: () => void;
  /** 直前と同じコースで始める */
  readonly retrySameCourse: () => void;
  readonly goToTitle: () => void;
  /** ポーズする・再開する */
  readonly togglePause: () => void;
  readonly touchKeys: React.MutableRefObject<TouchKeys>;
  readonly handleTouch: (
    key: keyof TouchKeys,
    value: boolean
  ) => (event: React.TouchEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) => void;
  readonly handleTap: () => void;
  /** 速度線（HIGH ランク時に画面端から流れるエフェクト） */
  readonly speedLines: readonly SpeedLine[];
  /** プレイヤー残像トレイル */
  readonly playerTrail: readonly TrailSample[];
  /** アクセシビリティ: 動きを抑制するかどうか */
  readonly reducedMotion: boolean;
}

/** ゲームエンジンフック: 状態管理・ゲームループロジックを統合 */
export const useGameEngine = (
  onScoreChange?: (score: number) => void
): UseGameEngineResult => {
  const { width: screenWidth, height: screenHeight } = CONFIG.screen;
  const { total: totalRamps, height: rampHeight } = CONFIG.ramp;
  const { min: minSpeed } = CONFIG.speed;

  // --- 状態 ---
  const [state, setState] = useState<GameStateValue>(GAME_STATE.TITLE);
  const [countdown, setCountdown] = useState(COUNTDOWN_START);
  const [player, setPlayer] = useState<Player>(createPlayer);
  /** 最新のプレイヤー。更新関数の外で次の状態を計算し、副作用を1回だけ起こすために持つ */
  const playerRef = useRef(player);
  const [speed, setSpeed] = useState<number>(minSpeed);
  const [camY, setCamY] = useState(0);
  const [ramps, setRamps] = useState<Ramp[]>([]);
  const [points, setPoints] = useState<ScoreBreakdown>(createScoreBreakdown);
  /** 最新の内訳。同じフレームで加点してから終わっても、保存する点に漏れなく入れるために持つ */
  const pointsRef = useRef(points);
  const [hiScore, setHiScore] = useState(0);
  const [lastRamp, setLastRamp] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [effect, setEffect] = useState<EffectState>({ type: undefined, timer: 0 });
  const [death, setDeath] = useState<DeathState | undefined>(undefined);
  const [nearMissCount, setNearMissCount] = useState(0);
  const [clearAnim, setClearAnim] = useState<ClearAnim>({ phase: 0, frame: 0 });
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [godMode, setGodMode] = useState(false);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [comboTimer, setComboTimer] = useState(0);
  const [dangerLevel, setDangerLevel] = useState(0);

  const isInProgress = state === GAME_STATE.COUNTDOWN || state === GAME_STATE.PLAY || state === GAME_STATE.PAUSED;
  /** 遊んでいる間はボーナスを除いた点、終わったら内訳の合計 */
  const score = isInProgress ? calcPlayScore(points) : calcFinalScore(points);

  /** ポーズを始めた時刻 */
  const pausedAtRef = useRef(0);
  const frameRef = useRef(0);
  /** 今のコースの種。同じ種からは同じコースができる */
  const courseSeedRef = useRef(0);
  const passedObs = useRef<Set<string>>(new Set());
  const nearObs = useRef<Set<string>>(new Set());
  const clockRef = useRef(createGameClock());
  /** 前フレームの速度ランク（ランク変化時の BGM 切替検出に使用） */
  const prevRankRef = useRef(0);
  /** 前フレームのプレイヤー接地状態（着地検出に使用） */
  const prevOnGroundRef = useRef(true);
  const reducedMotion = useReducedMotion();
  const motionScaleRef = useRef(1);
  useEffect(() => {
    motionScaleRef.current = resolveMotionScale(reducedMotion);
  }, [reducedMotion]);

  const {
    view: effectsView,
    resetEffects,
    advanceEffects,
    addParticles,
    addScorePopup,
    addNearMissEffect,
    addLandingDust,
    addBraceSparks,
    flashTransition,
    setShake,
    decayShake,
  } = useVisualEffects(frameRef, motionScaleRef);

  const isMobile = useIsMobile();

  // --- コールバック ---

  const updatePlayer = useCallback((next: Player) => {
    playerRef.current = next;
    setPlayer(next);
  }, []);

  const updatePoints = useCallback((next: ScoreBreakdown) => {
    pointsRef.current = next;
    setPoints(next);
  }, []);

  const gainPoints = useCallback(
    (kind: ScoreKind, amount: number) => updatePoints(addPoints(pointsRef.current, kind, amount)),
    [updatePoints]
  );

  const resetGameState = useCallback(() => {
    updatePlayer(createPlayer());
    setSpeed(minSpeed);
    setCamY(0);
    updatePoints(createScoreBreakdown());
    setLastRamp(0);
    setStartTime(Date.now());
    setEffect({ type: undefined, timer: 0 });
    setDeath(undefined);
    setNearMissCount(0);
    setClearAnim({ phase: 0, frame: 0 });
    setIsNewHighScore(false);
    setCombo(0);
    setMaxCombo(0);
    setComboTimer(0);
    setDangerLevel(0);
    resetEffects();
    passedObs.current = new Set();
    nearObs.current = new Set();
    frameRef.current = 0;
    clockRef.current = createGameClock();
    prevRankRef.current = 0;
    prevOnGroundRef.current = true;
    // BGM の速度ランクも初期化（前プレイの HIGH テンポが持ち越されないように）
    audio.setSpeedRank(0);
  }, [minSpeed, updatePlayer, updatePoints, resetEffects]);

  const startCourse = useCallback((seed: number) => {
    audio.init();
    courseSeedRef.current = seed;
    setRamps(rampGen.generate(createSeededRandom(seed), totalRamps));
    resetGameState();
    setCountdown(COUNTDOWN_START);
    setState(GAME_STATE.COUNTDOWN);
    audio.playMelody('start');
  }, [totalRamps, resetGameState]);

  const startCountdown = useCallback(() => startCourse(createSeed(Math.random)), [startCourse]);
  const retrySameCourse = useCallback(() => startCourse(courseSeedRef.current), [startCourse]);

  const startGame = useCallback(() => {
    setState(GAME_STATE.PLAY);
    setStartTime(Date.now());
    audio.startBGM();
  }, []);

  const goToTitle = useCallback(() => {
    setState(GAME_STATE.TITLE);
    setClearAnim({ phase: 0, frame: 0 });
    setIsNewHighScore(false);
    audio.stopBGM();
    audio.playMelody('title');
  }, []);

  /** ポーズする・再開する。止めていた時間は、タイムボーナスの経過時間に含めない */
  const togglePause = useCallback(() => {
    if (state === GAME_STATE.PLAY) {
      pausedAtRef.current = Date.now();
      audio.stopBGM();
      setState(GAME_STATE.PAUSED);
    } else if (state === GAME_STATE.PAUSED) {
      setStartTime(startTime + Date.now() - pausedAtRef.current);
      audio.startBGM();
      setState(GAME_STATE.PLAY);
    }
  }, [state, startTime]);

  /** 最終スコアを記録する */
  const commitScore = useCallback(
    () => {
      const finalScore = calcFinalScore(pointsRef.current);
      // 無敵の隠しコマンドで出した点は、記録に残さない
      if (godMode) return;
      setHiScore(prev => {
        if (finalScore > prev) {
          setIsNewHighScore(true);
          return finalScore;
        }
        return prev;
      });
      void saveScore(SCORE_KEY, finalScore);
    },
    [godMode]
  );

  const handleDeath = useCallback(
    (type: DeathState['type']) => {
      audio.stopBGM();
      audio.playMelody('gameOver');
      const rank = speedDomain.getRank(speed);
      commitScore();
      setDeath({ type, frame: 0, fast: rank === SPEED_RANK.HIGH });
      setShake(rank === SPEED_RANK.HIGH ? 18 : 6);
      addParticles(player.x, player.ramp * rampHeight - camY + 30, '#ff4444', rank === SPEED_RANK.HIGH ? 15 : 8);
      clockRef.current = triggerHitstop(clockRef.current, scaleFrames(CONFIG.juice.hitstop.death, motionScaleRef.current));
      setState(GAME_STATE.DYING);
    },
    [speed, player, camY, rampHeight, addParticles, setShake, commitScore]
  );

  const handleClear = useCallback(() => {
    audio.stopBGM();
    const elapsed = (Date.now() - startTime) / 1000;
    gainPoints('time', scoringDomain.calcTimeBonus(elapsed));
    commitScore();
    setClearAnim({ phase: 1, frame: 0 });
    setState(GAME_STATE.CLEAR);
    audio.playMelody('clear');
  }, [startTime, gainPoints, commitScore]);

  const showGameOver = useCallback(() => setState(GAME_STATE.OVER), []);

  const toggleGodMode = () => {
    audio.init();
    audio.play(!godMode ? 'score' : 'death');
    setGodMode(!godMode);
  };

  const { keys, touchKeys, takeJumpPress, handleTouch, handleTap } = useGameInput({
    state,
    clearPhase: clearAnim.phase,
    startCountdown,
    retrySameCourse,
    togglePause,
    goToTitle,
    onCheat: toggleGodMode,
  });

  useScreenTimers({ state, clockRef, setCountdown, setDeath, setClearAnim, decayShake, startGame, showGameOver });

  // --- Effects ---

  // ハイスコア読込
  useEffect(() => {
    let mounted = true;
    void getHighScore(SCORE_KEY).then(stored => {
      if (mounted) setHiScore(stored);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // スコア通知
  useEffect(() => {
    if (!onScoreChange) return;
    onScoreChange(score);
  }, [score, onScoreChange]);

  // ゲームループ
  useEffect(() => {
    if (state !== GAME_STATE.PLAY) return;

    /** 坂を下りた加点とコンボ、着地を画面と音に反映しながら移動する。ゴールしたら undefined を返す */
    const moveInFrame = (prev: Player, frameInput: InputState): Player | undefined => {
      const ramp = ramps[prev.ramp];
      if (!ramp) return prev;
      const moved = movePlayer(prev, ramp, { input: frameInput, speed, effect, ramps, screenWidth });
      const next = moved.player;
      if (moved.didJump) audio.play('jump');
      if (moved.reachedGoal) {
        handleClear();
        return undefined;
      }
      if (moved.changedRamp) {
        audio.play('rampChange');
        if (next.ramp > lastRamp) {
          setLastRamp(next.ramp);
          const gained = scoreRamp(speed, combo, comboTimer);
          setCombo(gained.combo);
          setComboTimer(gained.comboTimer);
          setMaxCombo(current => Math.max(current, gained.combo));
          gainPoints('ramp', gained.basePoints);
          gainPoints('combo', gained.comboPoints);
          if (gained.showsCombo) {
            audio.playCombo(gained.combo);
            addScorePopup(screenWidth / 2, COMBO_POPUP.y, `+${gained.points} (${gained.combo}x)`, '#ffaa00', COMBO_POPUP.vy);
          }
          gainPoints('speed', speedDomain.getBonus(speed));
          flashTransition();
        }
      }
      // 着地検出: 前フレームが空中で、坂の乗り換えまで終えたプレイヤーが接地に変化したとき
      if (!prevOnGroundRef.current && next.onGround) {
        audio.play('land');
        addLandingDust(next, ramps[next.ramp] ?? ramp, camY);
      }
      prevOnGroundRef.current = next.onGround;
      return next;
    };

    /** 障害物との当たりを、画面と音に反映しながら処理する。死んだら undefined を返す */
    const collideInFrame = (moved: Player, frame: number): Player | undefined => {
      const ramp = ramps[moved.ramp];
      if (!ramp) return moved;
      const rampY = moved.ramp * rampHeight - camY;
      const hitstop = (frames: number) => {
        clockRef.current = triggerHitstop(clockRef.current, scaleFrames(frames, motionScaleRef.current));
      };
      return collidePlayer(
        moved,
        ramp,
        {
          rank: speedDomain.getRank(speed),
          godMode,
          frame,
          screenWidth,
          passedObstacles: passedObs.current,
          nearObstacles: nearObs.current,
        },
        {
          onDie: handleDeath,
          onScore: ox => {
            audio.play('score');
            gainPoints('item', CONFIG.score.item);
            addParticles(ox, rampY + 25, '#ffdd00', 6);
            addScorePopup(ox, rampY, `+${CONFIG.score.item}`, '#ffdd00');
            hitstop(CONFIG.juice.hitstop.item);
          },
          onEffect: type => {
            if (!type) return;
            audio.play('hit');
            setEffect({ type, timer: CONFIG.effect.duration });
          },
          onEnemyKill: ox => {
            audio.play('enemyKill');
            gainPoints('enemy', CONFIG.score.enemy);
            setSpeed(current => Math.max(minSpeed, current - CONFIG.combat.enemyKillSlowdown));
            addParticles(ox, rampY + 25, '#ff8800', 10);
            addScorePopup(ox, rampY, `+${CONFIG.score.enemy}`, '#ff8800');
            hitstop(CONFIG.juice.hitstop.enemyKill);
          },
          onBounce: () => audio.play('hit'),
          onNearMiss: ox => {
            audio.play('nearMiss');
            setNearMissCount(current => current + 1);
            gainPoints('nearMiss', CONFIG.score.nearMiss);
            addNearMissEffect(ox, rampY + 25);
            addScorePopup(ox, rampY - 20, `NEAR MISS +${CONFIG.score.nearMiss}`, '#44ffaa');
            clockRef.current = triggerSlowMo(
              clockRef.current,
              scaleFrames(CONFIG.juice.slowMo.nearMissFrames, motionScaleRef.current),
              CONFIG.juice.slowMo.nearMissFactor,
            );
          },
        }
      );
    };

    const loop = window.setInterval(() => {
      // タイムスケールゲート: 停止/間引き tick は sim をスキップ
      const advance = advanceClock(clockRef.current);
      clockRef.current = advance.clock;
      if (!advance.shouldStepSim) {
        decayShake();
        return;
      }
      frameRef.current++;
      const input = readInput(keys.current, touchKeys.current, effect.type === EFFECT_TYPE.REVERSE, takeJumpPress());
      setEffect(current =>
        current.timer <= 0 ? { type: undefined, timer: 0 } : { ...current, timer: current.timer - 1 }
      );
      const ramp = ramps[player.ramp];
      const bracing = ramp !== undefined && physics.isBracing(input, ramp.dir);
      setSpeed(current => speedDomain.accelerate(current, input.accel, bracing));
      if (bracing) addBraceSparks(player, ramp, camY);
      setComboTimer(comboDomain.tick);
      advanceEffects({ player, ramp, speed, camY });

      // 速度ランク変化の検出（BGM プロファイル切替）
      const rank = speedDomain.getRank(speed);
      if (rank !== prevRankRef.current) {
        prevRankRef.current = rank;
        audio.setSpeedRank(rank);
      }
      if (ramp) setDangerLevel(dangerDomain.calcLevel(ramp.obs, player.x, ramp.dir, speed, screenWidth));

      const moved = moveInFrame(playerRef.current, input);
      const next = moved && collideInFrame(moved, frameRef.current);
      if (moved) updatePlayer(next ?? moved);
      // ゴールか死亡で終わったら、画面の切り替わりを待たずにループを止める
      if (!next) window.clearInterval(loop);
      setCamY(current => mathUtils.lerp(current, player.ramp * rampHeight - screenHeight / CONFIG.camera.offsetDivisor, CONFIG.camera.followRate));
    }, 1000 / 60);
    return () => window.clearInterval(loop);
  }, [state, screenWidth, screenHeight, minSpeed, rampHeight, keys, touchKeys, takeJumpPress, updatePlayer,
      advanceEffects, decayShake, flashTransition, addParticles, addScorePopup, addNearMissEffect, addLandingDust, addBraceSparks,
      speed, player, ramps, camY, effect, combo, comboTimer,
      lastRamp, godMode, gainPoints, handleDeath, handleClear]);

  // クリーンアップ
  useEffect(() => () => audio.cleanup(), []);

  return {
    gameState: state,
    hiScore,
    isNewHighScore,
    clearAnim,
    death,
    countdown,
    ramps,
    godMode,
    isMobile,
    player,
    speed,
    camY,
    score,
    points,
    maxCombo,
    effect,
    speedBonus: points.speed,
    combo,
    comboTimer,
    nearMissCount,
    dangerLevel,
    frameRef,
    startCountdown,
    retrySameCourse,
    goToTitle,
    togglePause,
    touchKeys,
    handleTouch,
    handleTap,
    reducedMotion,
    ...effectsView,
  };
};