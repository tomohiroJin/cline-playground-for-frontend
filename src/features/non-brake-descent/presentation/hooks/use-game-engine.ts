/**
 * ゲームエンジンフック
 *
 * 状態管理・入力・ゲームループを担い、画面のコンポーネントから分ける。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../../infrastructure/audio/game-audio';
import { CONFIG } from '../../domain/config';
import { EFFECT_TYPE, GAME_STATE, SPEED_RANK } from '../../domain/constants';
import { collisionDomain } from '../../domain/services/collision-service';
import { comboDomain } from '../../domain/services/combo-service';
import { dangerDomain } from '../../domain/services/danger-service';
import { geometryDomain } from '../../domain/services/geometry-service';
import { scoringDomain } from '../../domain/services/scoring-service';
import { speedDomain } from '../../domain/services/speed-service';
import { mathUtils } from '../../domain/math-utils';
import { createJetParticle, createNearMissEffect, createParticles, createScorePopup } from '../../domain/entities/particle';
import { createPlayer } from '../../domain/entities/player';
import { backgroundGen, rampGen } from '../../domain/services/generator-service';
import { useCheatCode } from './use-cheat-code';
import { particleSys } from '../../domain/services/particle-service';
import { physics } from '../../domain/services/physics-service';
import type {
  ClearAnim,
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
import { createCollisionHandlers } from '../../application/collision-handlers';
import { advanceClock, createGameClock, triggerHitstop, triggerSlowMo } from '../../application/game-loop/game-clock';
import { resolveMotionScale, scaleFrames } from '../../application/game-loop/motion-scale';
import { useReducedMotion } from './use-reduced-motion';
import { useIsMobile } from './use-is-mobile';
import { getHighScore, saveScore } from '../../../../shared/storage/score-storage';
import {
  spawnSpeedLines,
  updateSpeedLines,
} from '../../domain/services/speed-line-service';
import type { SpeedLine } from '../../domain/services/speed-line-service';
import { sampleTrail } from '../../domain/services/trail-service';
import type { TrailSample } from '../../domain/services/trail-service';
import { createDust } from '../../domain/services/dust-service';

const SCORE_KEY = 'non_brake_descent';

/** カウントダウンの開始の数 */
const COUNTDOWN_START = 3;

/** 残像トレイルの最大サンプル保持数 */
const MAX_TRAIL_SAMPLES = 10;

/** 着地時の土煙パーティクル数（通常着地） */
const DUST_PARTICLE_COUNT = 6;

/** 遊んでいる間に使うキー（ページのスクロールなどを止める） */
const PLAY_KEYS: readonly string[] = ['ArrowLeft', 'ArrowRight', 'KeyZ', 'KeyX'];

/** ボタンなど、Space や Enter を自分で使う要素か */
const usesKeyItself = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('button, a, input, select, textarea') !== null;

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
  readonly buildings: ReturnType<typeof backgroundGen.initBuildings>;
  readonly player: Player;
  readonly speed: number;
  readonly camY: number;
  readonly score: number;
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
  readonly clouds: ReturnType<typeof backgroundGen.initClouds>;
  readonly frameRef: React.MutableRefObject<number>;
  readonly startCountdown: () => void;
  readonly goToTitle: () => void;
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
  const [score, setScore] = useState(0);
  const [hiScore, setHiScore] = useState(0);
  const [lastRamp, setLastRamp] = useState(0);
  const [speedBonus, setSpeedBonus] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [effect, setEffect] = useState<EffectState>({ type: undefined, timer: 0 });
  const [death, setDeath] = useState<DeathState | undefined>(undefined);
  const [shake, setShake] = useState(0);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [jetParticles, setJetParticles] = useState<Particle[]>([]);
  const [scorePopups, setScorePopups] = useState<ScorePopup[]>([]);
  const [nearMissEffects, setNearMissEffects] = useState<NearMissEffect[]>([]);
  const [nearMissCount, setNearMissCount] = useState(0);
  const [clearAnim, setClearAnim] = useState<ClearAnim>({ phase: 0, frame: 0 });
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [godMode, setGodMode] = useState(false);
  const [combo, setCombo] = useState(0);
  const [comboTimer, setComboTimer] = useState(0);
  const [transitionEffect, setTransitionEffect] = useState(0);
  const [clouds, setClouds] = useState(backgroundGen.initClouds(Math.random));
  const [buildings] = useState(() => backgroundGen.initBuildings(Math.random));
  const [dangerLevel, setDangerLevel] = useState(0);
  /** 速度線の状態 */
  const [speedLines, setSpeedLines] = useState<SpeedLine[]>([]);
  /** プレイヤー残像トレイルの状態 */
  const [playerTrail, setPlayerTrail] = useState<TrailSample[]>([]);

  const frameRef = useRef(0);
  const keys = useRef<Record<string, boolean>>({});
  const touchKeys = useRef<TouchKeys>({ left: false, right: false, accel: false, jump: false });
  const passedObs = useRef<Set<string>>(new Set());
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

  const isMobile = useIsMobile();
  const handleCheat = useCheatCode('jinjinjin', () => {
    audio.init();
    audio.play(!godMode ? 'score' : 'death');
    setGodMode(!godMode);
  });

  // --- コールバック ---

  const addParticles = useCallback((x: number, y: number, color: string, count: number) => {
    setParticles(prev => [...prev, ...createParticles(Math.random, x, y, color, count)]);
  }, []);

  const addScorePopup = useCallback((x: number, y: number, text: string, color: string) => {
    setScorePopups(prev => [...prev, createScorePopup(x, y, text, color)]);
  }, []);

  const updatePlayer = useCallback((next: Player) => {
    playerRef.current = next;
    setPlayer(next);
  }, []);

  const resetGameState = useCallback(() => {
    updatePlayer(createPlayer());
    setSpeed(minSpeed);
    setCamY(0);
    setScore(0);
    setLastRamp(0);
    setSpeedBonus(0);
    setStartTime(Date.now());
    setEffect({ type: undefined, timer: 0 });
    setDeath(undefined);
    setParticles([]);
    setJetParticles([]);
    setScorePopups([]);
    setNearMissEffects([]);
    setNearMissCount(0);
    setClearAnim({ phase: 0, frame: 0 });
    setIsNewHighScore(false);
    setCombo(0);
    setComboTimer(0);
    setTransitionEffect(0);
    setDangerLevel(0);
    setSpeedLines([]);
    setPlayerTrail([]);
    setClouds(backgroundGen.initClouds(Math.random));
    passedObs.current = new Set();
    frameRef.current = 0;
    clockRef.current = createGameClock();
    prevRankRef.current = 0;
    prevOnGroundRef.current = true;
    // BGM の速度ランクも初期化（前プレイの HIGH テンポが持ち越されないように）
    audio.setSpeedRank(0);
  }, [minSpeed, updatePlayer]);

  const startCountdown = useCallback(() => {
    audio.init();
    setRamps(rampGen.generate(Math.random, totalRamps));
    resetGameState();
    setCountdown(COUNTDOWN_START);
    setState(GAME_STATE.COUNTDOWN);
    audio.playMelody('start');
  }, [totalRamps, resetGameState]);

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

  const commitScore = useCallback(
    (finalScore: number) => {
      setScore(finalScore);
      setHiScore(prev => {
        if (finalScore > prev) {
          setIsNewHighScore(true);
          return finalScore;
        }
        return prev;
      });
      void saveScore(SCORE_KEY, finalScore);
    },
    []
  );

  const handleDeath = useCallback(
    (type: DeathState['type']) => {
      audio.stopBGM();
      audio.playMelody('gameOver');
      const rank = speedDomain.getRank(speed);
      const finalScore = scoringDomain.calcFinal(score, speedBonus);
      commitScore(finalScore);
      setDeath({ type, frame: 0, fast: rank === SPEED_RANK.HIGH });
      setShake(rank === SPEED_RANK.HIGH ? 18 : 6);
      addParticles(player.x, player.ramp * rampHeight - camY + 30, '#ff4444', rank === SPEED_RANK.HIGH ? 15 : 8);
      clockRef.current = triggerHitstop(clockRef.current, scaleFrames(CONFIG.juice.hitstop.death, motionScaleRef.current));
      setState(GAME_STATE.DYING);
    },
    [speed, score, speedBonus, player, camY, rampHeight, addParticles, commitScore]
  );

  const handleClear = useCallback(() => {
    audio.stopBGM();
    const elapsed = (Date.now() - startTime) / 1000;
    const timeBonus = scoringDomain.calcTimeBonus(elapsed);
    const finalScore = scoringDomain.calcFinal(score, speedBonus, timeBonus);
    commitScore(finalScore);
    setClearAnim({ phase: 1, frame: 0 });
    setState(GAME_STATE.CLEAR);
    audio.playMelody('clear');
  }, [score, speedBonus, startTime, commitScore]);

  const handleTouch = useCallback(
    (key: keyof TouchKeys, value: boolean) =>
      (event: React.TouchEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        touchKeys.current[key] = value;
      },
    []
  );

  const handleTap = useCallback(() => {
    if (state === GAME_STATE.TITLE || state === GAME_STATE.OVER || (state === GAME_STATE.CLEAR && clearAnim.phase === 2)) {
      startCountdown();
    }
  }, [state, clearAnim.phase, startCountdown]);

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

  // カウントダウン
  useEffect(() => {
    if (state !== GAME_STATE.COUNTDOWN) return;
    let count = COUNTDOWN_START;
    const iv = window.setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count <= 0) {
        window.clearInterval(iv);
        audio.play('countdownGo');
        startGame();
        return;
      }
      audio.play('countdown');
    }, CONFIG.animation.countdownInterval);
    return () => window.clearInterval(iv);
  }, [state, startGame]);

  // 死亡アニメーション
  useEffect(() => {
    if (state !== GAME_STATE.DYING) return;
    let frame = 0;
    const iv = window.setInterval(() => {
      // 死亡時ヒットストップ: 衝撃の一瞬を止める（死亡フレーム進行を凍結）
      const advance = advanceClock(clockRef.current);
      clockRef.current = advance.clock;
      if (!advance.shouldStepSim) {
        setShake(current => Math.max(0, current * CONFIG.animation.shakeDecay));
        return;
      }
      if (frame >= CONFIG.animation.deathFrames) {
        window.clearInterval(iv);
        setState(GAME_STATE.OVER);
      } else {
        frame += 1;
        const nextFrame = frame;
        setDeath(current => current && { ...current, frame: nextFrame });
      }
      setShake(current => Math.max(0, current * CONFIG.animation.shakeDecay));
    }, CONFIG.animation.deathAnimInterval);
    return () => window.clearInterval(iv);
  }, [state]);

  // ゲームオーバー画面のメロディ（画面を離れたり再挑戦したりしたら鳴らさない）
  useEffect(() => {
    if (state !== GAME_STATE.OVER) return;
    const timer = window.setTimeout(() => {
      audio.playMelody('gameOverScreen');
      audio.playMelody('rankReveal');
    }, CONFIG.animation.gameOverScreenDelay);
    return () => window.clearTimeout(timer);
  }, [state]);

  // スコア通知
  useEffect(() => {
    if (!onScoreChange) return;
    onScoreChange(score);
  }, [score, onScoreChange]);

  // クリアアニメーション
  useEffect(() => {
    if (state !== GAME_STATE.CLEAR) return;
    let anim: ClearAnim = { phase: 1, frame: 0 };
    const iv = window.setInterval(() => {
      if (anim.phase === 1 && anim.frame >= CONFIG.animation.clearPhase1Frames) {
        audio.playMelody('rankReveal');
        anim = { phase: 2, frame: 0 };
      } else {
        anim = { ...anim, frame: anim.frame + 1 };
      }
      setClearAnim(anim);
    }, CONFIG.animation.clearAnimInterval);
    return () => window.clearInterval(iv);
  }, [state]);

  // キーイベント
  useEffect(() => {
    const isRunning =
      state === GAME_STATE.COUNTDOWN || state === GAME_STATE.PLAY || state === GAME_STATE.DYING;
    const down = (event: KeyboardEvent) => {
      // ボタンなどにフォーカスがあるときの Space は、その要素に任せる（二重の開始も防ぐ）
      if (event.code === 'Space' && usesKeyItself(event.target)) return;
      keys.current[event.code] = true;
      if (state === GAME_STATE.OVER || (state === GAME_STATE.CLEAR && clearAnim.phase === 2)) {
        if (event.code === 'Space') startCountdown();
        else if (event.code === 'Escape' || event.code === 'KeyT') goToTitle();
      } else if (state === GAME_STATE.TITLE) {
        if (event.code === 'Space') startCountdown();
        handleCheat(event.key);
      }
      // 止めるのはゲームが使うキーだけ。Tab・F5 や Ctrl などとの組み合わせはブラウザに任せる
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const isGameKey = event.code === 'Space' || (isRunning && PLAY_KEYS.includes(event.code));
      if (isGameKey && !hasModifier) event.preventDefault();
    };
    const up = (event: KeyboardEvent) => {
      keys.current[event.code] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [state, clearAnim.phase, startCountdown, goToTitle, handleCheat]);

  // タイトル BGM
  useEffect(() => {
    if (state === GAME_STATE.TITLE) {
      const t = window.setTimeout(() => audio.playMelody('title'), CONFIG.animation.titleMelodyDelay);
      return () => window.clearTimeout(t);
    }
    return;
  }, [state]);

  // ゲームループ
  useEffect(() => {
    if (state !== GAME_STATE.PLAY) return;
    const loop = window.setInterval(() => {
      // タイムスケールゲート: 停止/間引き tick は sim をスキップ
      const advance = advanceClock(clockRef.current);
      clockRef.current = advance.clock;
      if (!advance.shouldStepSim) {
        setShake(current => Math.max(0, current * CONFIG.animation.shakeDecay));
        return;
      }
      frameRef.current++;
      const frame = frameRef.current;
      const keyState = keys.current;
      const touchState = touchKeys.current;
      const reverse = effect.type === EFFECT_TYPE.REVERSE;
      const input: InputState = {
        left: reverse ? keyState.ArrowRight || touchState.right : keyState.ArrowLeft || touchState.left,
        right: reverse ? keyState.ArrowLeft || touchState.left : keyState.ArrowRight || touchState.right,
        accel: keyState.KeyZ || touchState.accel,
        jump: keyState.KeyX || touchState.jump,
      };
      setEffect(current =>
        current.timer <= 0 ? { type: undefined, timer: 0 } : { ...current, timer: current.timer - 1 }
      );
      setSpeed(current => speedDomain.accelerate(current, input.accel));
      setParticles(current => particleSys.updateAndFilter(current, particleSys.updateParticle));
      setScorePopups(current => particleSys.updateAndFilter(current, particleSys.updatePopup));
      setNearMissEffects(current => particleSys.updateAndFilter(current, particleSys.updateNearMiss));
      setComboTimer(comboDomain.tick);
      setTransitionEffect(current => Math.max(0, current - 0.1));
      setClouds(current => particleSys.updateClouds(Math.random, current, speed));
      setJetParticles(prev => {
        let updated = particleSys.updateAndFilter(prev, particleSys.updateParticle);
        if (speed > CONFIG.particle.jetSpeedThreshold && frameRef.current % 2 === 0) {
          const ramp = ramps[player.ramp];
          if (ramp) {
            const geo = geometryDomain.getRampGeometry(ramp, screenWidth, rampHeight);
            const slopeY = geometryDomain.getSlopeY(player.x, geo, ramp.type);
            updated = [...updated, createJetParticle(Math.random, player.x, player.ramp * rampHeight - camY + slopeY, ramp.dir)];
          }
        }
        return updated;
      });
      // 速度線の更新・生成（HIGH ランク時のみ生成）
      const currentRank = speedDomain.getRank(speed);
      setSpeedLines(prev => {
        const updated = updateSpeedLines(prev);
        return motionScaleRef.current > 0
          ? spawnSpeedLines(Math.random, updated, currentRank, screenWidth, screenHeight)
          : updated;
      });

      // プレイヤー残像トレイルの更新（高速時かつ reduced-motion 無効時のみサンプル追加）
      // 注: jetParticles と同様、当該 tick の setPlayer 更新前のプレイヤー位置（前フレーム相当）でサンプリングする。残像演出としては許容範囲。
      const trailRamp = ramps[player.ramp];
      if (trailRamp) {
        const trailGeo = geometryDomain.getRampGeometry(trailRamp, screenWidth, rampHeight);
        const trailSlopeY = geometryDomain.getSlopeY(player.x, trailGeo, trailRamp.type);
        const trailY = player.ramp * rampHeight - camY + trailSlopeY;
        const isHighSpeed = speed > CONFIG.particle.jetSpeedThreshold;
        const enableTrail = motionScaleRef.current > 0 && isHighSpeed;
        setPlayerTrail(prev =>
          sampleTrail(prev, player.x, trailY, enableTrail ? MAX_TRAIL_SAMPLES : 0)
        );
      }

      // 速度ランク変化の検出（BGM プロファイル切替）
      if (currentRank !== prevRankRef.current) {
        prevRankRef.current = currentRank;
        audio.setSpeedRank(currentRank);
      }

      const currentRampInLoop = ramps[player.ramp];
      if (currentRampInLoop) {
        setDangerLevel(dangerDomain.calcLevel(currentRampInLoop.obs, player.x, currentRampInLoop.dir, speed, screenWidth));
      }
      /** 移動・ジャンプ・坂の乗り換えを進める。ゴールしたら undefined を返す */
      const movePlayer = (prev: Player): Player | undefined => {
        const ramp = ramps[prev.ramp];
        if (!ramp) return prev;
        let updated = physics.applyMovement(prev, input, speed, ramp.dir);
        const jumpResult = physics.applyJump(updated, input, effect.type, effect.timer);
        updated = jumpResult.player;
        if (jumpResult.didJump) audio.play('jump');

        // 先にゴール／ランプ遷移を解決し、最終的に確定するプレイヤーを求める。
        // 着地検出はこの確定プレイヤーで行うことで、遷移時に prevOnGroundRef が
        // 実際に返すプレイヤーと食い違って誤発火するのを防ぐ。
        const transition = physics.checkTransition(updated, ramps, screenWidth);
        if (transition.isGoal) {
          handleClear();
          return undefined;
        }

        let finalPlayer = updated;
        let finalRamp = ramp;
        if (transition.transitioned) {
          audio.play('rampChange');
          if (transition.player.ramp > lastRamp) {
            setLastRamp(transition.player.ramp);
            const scoreResult = scoringDomain.calcRampScore(speed, comboTimer > 0 ? combo : 0);
            if (comboDomain.shouldActivate(speed)) {
              const comboResult = comboDomain.increment(combo, comboTimer);
              setCombo(comboResult.combo);
              setComboTimer(comboResult.timer);
              if (comboResult.combo > 1) {
                const comboScore = scoringDomain.calcRampScore(speed, comboResult.combo);
                setScore(current => current + comboScore.base + comboScore.bonus);
                audio.playCombo(comboResult.combo);
                addScorePopup(screenWidth / 2, 120, `+${comboScore.base + comboScore.bonus} (${comboResult.combo}x)`, '#ffaa00');
              } else {
                setScore(current => current + scoreResult.base);
              }
            } else {
              const reset = comboDomain.reset();
              setCombo(reset.combo);
              setComboTimer(reset.timer);
              setScore(current => current + scoreResult.base);
            }
            setSpeedBonus(current => current + speedDomain.getBonus(speed));
            setTransitionEffect(1);
          }
          finalPlayer = transition.player;
          finalRamp = ramps[transition.player.ramp] ?? ramp;
        }

        // 着地検出: 前フレームが空中で確定プレイヤーが接地に変化したとき
        const wasOnGround = prevOnGroundRef.current;
        if (!wasOnGround && finalPlayer.onGround) {
          audio.play('land');
          if (motionScaleRef.current > 0) {
            // 着地点の画面 Y 座標を計算して土煙を生成。
            // camY は jetParticles/トレイルと同様に前フレーム相当だが、土煙は短命バーストのため許容範囲。
            const dustGeo = geometryDomain.getRampGeometry(finalRamp, screenWidth, rampHeight);
            const dustSlopeY = geometryDomain.getSlopeY(finalPlayer.x, dustGeo, finalRamp.type);
            const dustScreenY = finalPlayer.ramp * rampHeight - camY + dustSlopeY;
            setParticles(prevParticles => [
              ...prevParticles,
              ...createDust(Math.random, finalPlayer.x, dustScreenY, DUST_PARTICLE_COUNT),
            ]);
          }
        }
        prevOnGroundRef.current = finalPlayer.onGround;

        return finalPlayer;
      };
      /** 障害物との当たりを処理する。死んだら undefined を返す */
      const collidePlayer = (prev: Player): Player | undefined => {
        const ramp = ramps[prev.ramp];
        if (!ramp) return prev;
        let bounced = prev;
        const handlers = createCollisionHandlers(
          speedDomain.getRank(speed),
          {
            onDie: handleDeath,
            onScore: ox => {
              audio.play('score');
              setScore(current => current + CONFIG.score.item);
              addParticles(ox, prev.ramp * rampHeight - camY + 25, '#ffdd00', 6);
              addScorePopup(ox, prev.ramp * rampHeight - camY, `+${CONFIG.score.item}`, '#ffdd00');
              clockRef.current = triggerHitstop(clockRef.current, scaleFrames(CONFIG.juice.hitstop.item, motionScaleRef.current));
            },
            onEffect: type => {
              if (!type) return;
              audio.play('hit');
              setEffect({ type, timer: CONFIG.effect.duration });
            },
            onEnemyKill: ox => {
              audio.play('enemyKill');
              setScore(current => current + CONFIG.score.enemy);
              setSpeed(current => Math.max(minSpeed, current - CONFIG.combat.enemyKillSlowdown));
              addParticles(ox, prev.ramp * rampHeight - camY + 25, '#ff8800', 10);
              addScorePopup(ox, prev.ramp * rampHeight - camY, `+${CONFIG.score.enemy}`, '#ff8800');
              clockRef.current = triggerHitstop(clockRef.current, scaleFrames(CONFIG.juice.hitstop.enemyKill, motionScaleRef.current));
            },
            onBounce: vx => {
              audio.play('hit');
              bounced = { ...bounced, vx };
            },
          },
          godMode
        );
        for (const obstacle of ramp.obs) {
          if (!collisionDomain.isActive(obstacle)) continue;
          // 敵は揺れて描かれるので、見えている位置で判定する
          const offset = geometryDomain.getObstacleOffset(obstacle, frame);
          const ox = geometryDomain.getObstacleX(obstacle, ramp, screenWidth) + offset.dx;
          const col = collisionDomain.check(prev.x, ox, prev.jumping, prev.y - offset.dy);
          const obsId = `${prev.ramp}-${obstacle.pos}`;
          if (collisionDomain.isDangerous(obstacle.t) && col.nearMiss && !passedObs.current.has(obsId)) {
            passedObs.current.add(obsId);
            audio.play('nearMiss');
            setNearMissCount(current => current + 1);
            setScore(current => current + CONFIG.score.nearMiss);
            setNearMissEffects(current => [
              ...current,
              createNearMissEffect(ox, prev.ramp * rampHeight - camY + 25),
            ]);
            addScorePopup(ox, prev.ramp * rampHeight - camY - 20, `NEAR MISS +${CONFIG.score.nearMiss}`, '#44ffaa');
            clockRef.current = triggerSlowMo(
              clockRef.current,
              scaleFrames(CONFIG.juice.slowMo.nearMissFrames, motionScaleRef.current),
              CONFIG.juice.slowMo.nearMissFactor,
            );
          }
          const handler = handlers[obstacle.t];
          if (handler) {
            const result = handler(col, obstacle, ox, prev.x);
            if (result === true) return undefined;
            if (result === 'slow') return { ...prev, vx: -prev.vx * CONFIG.combat.bounceMultiplier };
          }
        }
        return bounced;
      };
      const moved = movePlayer(playerRef.current);
      const next = moved && collidePlayer(moved);
      if (moved) updatePlayer(next ?? moved);
      // ゴールか死亡で終わったら、画面の切り替わりを待たずにループを止める
      if (!next) window.clearInterval(loop);
      setCamY(current => mathUtils.lerp(current, player.ramp * rampHeight - screenHeight / CONFIG.camera.offsetDivisor, CONFIG.camera.followRate));
    }, 1000 / 60);
    return () => window.clearInterval(loop);
  }, [state, screenWidth, screenHeight, minSpeed, rampHeight, addParticles, addScorePopup, updatePlayer,
      speed, player, ramps, camY, effect, combo, comboTimer,
      lastRamp, godMode, handleDeath, handleClear]);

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
    buildings,
    player,
    speed,
    camY,
    score,
    effect,
    speedBonus,
    combo,
    comboTimer,
    nearMissCount,
    dangerLevel,
    particles,
    jetParticles,
    scorePopups,
    nearMissEffects,
    shake,
    transitionEffect,
    clouds,
    frameRef,
    startCountdown,
    goToTitle,
    touchKeys,
    handleTouch,
    handleTap,
    speedLines,
    playerTrail,
    reducedMotion,
  };
};
