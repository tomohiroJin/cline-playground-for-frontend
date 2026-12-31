// ============================================================================
// Deep Sea Interceptor - カスタムフック
// ============================================================================

import { useState, useEffect, useRef, useCallback, useReducer } from 'react';
import { getHighScore, saveScore } from '../../../../shared/storage/score-storage';
import { createAudioSystem } from '../../infrastructure/audio';
import { CHARGE_READY_LEVEL, CONFIG, DIFFICULTY_CONFIG, WEAPON_COOLDOWN } from '../../domain/constants';
import { createFramePacer, UPDATE_INTERVAL_MS } from '../../domain/frame-pacer';
import { createInitialGameState, createInitialUiState } from '../../domain/initial-state';
import { updateFrame } from '../../domain/game-logic';
import { isShooting } from '../../domain/player-control';
import { calculateRank, TOTAL_STAGES } from '../../domain/rank';
import { createBulletsForWeapon, createChargedShot } from '../../domain/weapon';
import { checkNewAchievements } from '../../domain/achievements';
import { loadAchievements, saveAchievements } from '../../infrastructure/achievement-storage';
import { checkTestModeInput } from '../../domain/test-mode';
import type { GameState, UiState, WeaponType, Difficulty, Achievement } from '../../domain/types';
import { useTouchControlsVisibility } from './use-touch-controls-visibility';

/** ゲーム画面の状態 */
export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover' | 'ending';

const GAME_KEY = 'deep_sea_shooter';

/** ポーズと再開に使うキー */
const PAUSE_KEYS: readonly string[] = ['Escape', 'p'];

/** ゲーム操作に使用するキーの一覧 */
const GAME_CONTROL_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'w',
  'a',
  's',
  'd',
  'z',
  'x',
  ' ',
] as const;

// ----------------------------------------------------------------------------
// useTestMode - テストモード入力検知フック
// ----------------------------------------------------------------------------

/** テストモードの状態管理に必要な引数 */
interface UseTestModeArgs {
  gameState: ScreenState;
  audio: React.MutableRefObject<ReturnType<typeof createAudioSystem>>;
}

/** タイトル画面でのキー入力によるテストモード検知を管理する */
function useTestMode({ gameState, audio }: UseTestModeArgs) {
  const [testMode, setTestMode] = useState(false);
  const testModeBuffer = useRef('');

  // テストモード入力検知（タイトル画面のみ）
  useEffect(() => {
    if (gameState !== 'title') return;
    const handleTestModeInput = (e: KeyboardEvent) => {
      if (e.type !== 'keydown') return;
      const key = e.key.toLowerCase();
      if (/^[a-z]$/.test(key)) {
        testModeBuffer.current += key;
        // バッファを最新20文字に制限
        if (testModeBuffer.current.length > 20) {
          testModeBuffer.current = testModeBuffer.current.slice(-20);
        }
        const result = checkTestModeInput(testModeBuffer.current);
        if (result.activated && !testMode) {
          setTestMode(true);
          testModeBuffer.current = '';
          audio.current.init();
          audio.current.play('testModeActivated');
        }
      }
    };
    window.addEventListener('keydown', handleTestModeInput);
    return () => window.removeEventListener('keydown', handleTestModeInput);
  }, [gameState, testMode, audio]);

  // タイトルに戻った時にテストモード解除（ゲーム終了→タイトル遷移時のみ）
  const prevGameState = useRef<ScreenState>(gameState);
  useEffect(() => {
    if (prevGameState.current !== 'title' && gameState === 'title') {
      setTestMode(false);
      testModeBuffer.current = '';
    }
    prevGameState.current = gameState;
  }, [gameState]);

  return { testMode };
}

// ----------------------------------------------------------------------------
// ゲーム終了時の処理（実績チェック・スコア保存）
// ----------------------------------------------------------------------------

/** ゲーム終了時の実績チェックとスコア保存を行う */
function handleGameEnd(
  event: 'gameover' | 'ending',
  gameData: GameState,
  now: number,
  resultUiState: UiState,
  isTestMode: boolean,
  audioRef: ReturnType<typeof createAudioSystem>,
  setNewAchievements: React.Dispatch<React.SetStateAction<Achievement[]>>
) {
  // テストモードと練習では、スコアも実績も残さない
  if (isTestMode || resultUiState.isPractice) {
    setNewAchievements([]);
    return;
  }
  saveScore(GAME_KEY, resultUiState.score);

  // 実績チェック
  const playTime = now - (gameData.gameStartTime || now);
  const stagesCleared = event === 'ending' ? TOTAL_STAGES : resultUiState.stage - 1;
  const { rank } = calculateRank({ ...gameData, stagesCleared });
  const stats = {
    score: resultUiState.score,
    maxCombo: gameData.maxCombo,
    grazeCount: gameData.grazeCount,
    livesLost: gameData.livesLost,
    playTime,
    difficulty: resultUiState.difficulty,
    weaponType: resultUiState.weaponType,
    stagesCleared,
    rank,
  };
  const saved = loadAchievements();
  const newAch = checkNewAchievements(stats, saved);
  if (newAch.length > 0) {
    saved.unlockedIds.push(...newAch.map(a => a.id));
    saved.lastUpdated = Date.now();
    saveAchievements(saved);
    setNewAchievements(newAch);
    audioRef.play('achievement');
  } else {
    setNewAchievements([]);
  }
}

// ----------------------------------------------------------------------------
// ショット・チャージの入力処理関数
// ----------------------------------------------------------------------------

/** 通常ショットの発射処理。溜めている間は撃たない */
function fireShot(
  gameData: GameState,
  now: number,
  weaponType: WeaponType,
  power: number,
  spreadTime: number,
  audioRef: ReturnType<typeof createAudioSystem>
) {
  const cooldown = WEAPON_COOLDOWN[weaponType];
  if (!gameData.charging && now - gameData.lastShotTime >= cooldown) {
    const hasSpread = spreadTime > now;
    const newBullets = createBulletsForWeapon(
      Math.random,
      gameData.player.x,
      gameData.player.y,
      weaponType,
      power,
      hasSpread
    );
    gameData.bullets.push(...newBullets);
    gameData.lastShotTime = now;
    audioRef.play('shot');
  }
}

/** チャージショットの解放処理 */
function releaseCharge(
  gameData: GameState,
  weaponType: WeaponType,
  power: number,
  audioRef: ReturnType<typeof createAudioSystem>
) {
  if (gameData.charging) {
    if (gameData.chargeLevel >= CHARGE_READY_LEVEL) {
      gameData.bullets.push(...createChargedShot(Math.random, gameData.player.x, gameData.player.y, weaponType, power));
      audioRef.play('charged');
    }
    gameData.charging = false;
    gameData.chargeLevel = 0;
  }
}

// ----------------------------------------------------------------------------
// useDeepSeaGame - メインゲームフック
// ----------------------------------------------------------------------------

/** Deep Sea Interceptor のメインゲームフック */
export function useDeepSeaGame() {
  const [gameState, setGameState] = useState<ScreenState>('title');
  const [uiState, setUiState] = useState<UiState>(createInitialUiState());
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponType>('torpedo');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('standard');
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([]);
  const [, forceRender] = useReducer(x => x + 1, 0) as [number, () => void];

  const gameData = useRef<GameState>(createInitialGameState());
  const audio = useRef(createAudioSystem());
  const raf = useRef<number | null>(null);

  /**
   * ゲームの中の時刻
   *
   * タブが裏にある間など、更新せずに捨てた時間の分だけ実際の時刻より遅れる。敵の射撃の間隔や
   * 無敵時間（時刻で決まる）と、敵や弾の動き（更新の回数で決まる）を、一緒に止めるため。
   */
  const skippedMs = useRef(0);
  /** ポーズした時の実際の時刻。ポーズしていなければ null */
  const pausedAt = useRef<number | null>(null);
  const gameNow = useCallback(() => (pausedAt.current ?? Date.now()) - skippedMs.current, []);

  // テストモード管理
  const { testMode } = useTestMode({ gameState, audio });

  // ハイスコア読み込み
  useEffect(() => {
    getHighScore(GAME_KEY).then(h => {
      setUiState(prev => ({ ...prev, highScore: h }));
    });
  }, []);

  const touchControls = useTouchControlsVisibility();

  /** 指定した面と強さで始める */
  const beginRun = useCallback((stage: number, entry: GameState['stageEntry'], isPractice: boolean) => {
    audio.current.init();
    setNewAchievements([]);
    pausedAt.current = null;
    const diffConfig = DIFFICULTY_CONFIG[selectedDifficulty];
    gameData.current = createInitialGameState();
    gameData.current.gameStartTime = gameNow();
    gameData.current.stageEntry = entry;
    const isTestMode = testMode;
    setUiState(p => ({
      ...p,
      score: 0,
      lives: isTestMode ? 99 : diffConfig.initialLives,
      power: isTestMode ? CONFIG.player.maxPower : entry.power,
      stage,
      shieldEndTime: isTestMode ? Infinity : 0,
      speedLevel: isTestMode ? CONFIG.player.maxSpeedLevel : entry.speedLevel,
      spreadTime: isTestMode ? Infinity : 0,
      combo: 0,
      multiplier: 1.0,
      grazeCount: 0,
      maxCombo: 0,
      difficulty: selectedDifficulty,
      weaponType: selectedWeapon,
      testMode: isTestMode,
      isPractice,
    }));
    getHighScore(GAME_KEY).then(highScore => {
      setUiState(p => ({ ...p, highScore }));
    });
    setGameState('playing');
  }, [selectedWeapon, selectedDifficulty, testMode, gameNow]);

  // 最初の面から始める
  const startGame = useCallback(() => beginRun(1, createInitialGameState().stageEntry, false), [beginRun]);

  // 落ちた面を、その面に入った時の強さから練習する
  const startPractice = useCallback(
    () => beginRun(uiState.stage, gameData.current.stageEntry, true),
    [beginRun, uiState.stage]
  );

  // チャージ処理
  const handleCharge = useCallback(() => {
    releaseCharge(gameData.current, selectedWeapon, uiState.power, audio.current);
  }, [selectedWeapon, uiState.power]);

  // CHARGE ボタンを押した・離した
  const handleTouchCharge = useCallback(
    (isDown: boolean) => {
      if (isDown) {
        gameData.current.charging = true;
        gameData.current.chargeStartTime = gameNow();
      } else {
        handleCharge();
      }
    },
    [handleCharge, gameNow]
  );

  // 押している操作を全て離した扱いにする
  const releaseInputs = useCallback(() => {
    gameData.current.keys = {};
    gameData.current.input = { dx: 0, dy: 0 };
    handleCharge();
  }, [handleCharge]);

  // ポーズと再開。止まっている間はゲームの中の時刻も止める
  const togglePause = useCallback(() => {
    if (gameState === 'playing') {
      releaseInputs();
      pausedAt.current = Date.now();
      setGameState('paused');
    } else if (gameState === 'paused') {
      skippedMs.current += Date.now() - (pausedAt.current ?? Date.now());
      pausedAt.current = null;
      setGameState('playing');
    }
  }, [gameState, releaseInputs]);

  // キーで操作し始めたら画面の操作ボタンを隠す。指で押していたものは離した扱いにする
  const { canHide, hideForKeyboard } = touchControls;
  const switchToKeyboard = useCallback(() => {
    if (!canHide) return;
    releaseInputs();
    hideForKeyboard();
  }, [canHide, hideForKeyboard, releaseInputs]);

  // キーボード入力
  const handleInput = useCallback(
    (e: KeyboardEvent) => {
      // Caps Lock や Shift で大文字になっても同じキーとして扱う
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const isDown = e.type === 'keydown';
      if (PAUSE_KEYS.includes(k) && (gameState === 'playing' || gameState === 'paused')) {
        e.preventDefault();
        if (isDown && !e.repeat) togglePause();
        return;
      }
      // ほかの操作はプレイ中だけ受け取る。ほかの画面では、Space などでボタンを押せるようにしておく
      if (gameState !== 'playing') return;
      if ((GAME_CONTROL_KEYS as readonly string[]).includes(k)) {
        if (e.preventDefault) e.preventDefault();
        if (isDown) switchToKeyboard();
        gameData.current.keys[k] = isDown;

        // ショット（z キー）。押した瞬間に1回撃ち、続きはゲームループが撃つ
        if (isDown && !e.repeat && k === 'z') {
          fireShot(gameData.current, gameNow(), uiState.weaponType, uiState.power, uiState.spreadTime, audio.current);
        }
        // チャージ操作（x キー）
        if (k === 'x') {
          if (isDown && !gameData.current.charging) {
            gameData.current.charging = true;
            gameData.current.chargeStartTime = gameNow();
          } else if (!isDown && gameData.current.charging) {
            handleCharge();
          }
        }
      }
    },
    [gameState, uiState.power, uiState.spreadTime, uiState.weaponType, handleCharge, togglePause, gameNow, switchToKeyboard]
  );

  // キーボードイベントリスナー
  useEffect(() => {
    window.addEventListener('keydown', handleInput);
    window.addEventListener('keyup', handleInput);
    return () => {
      window.removeEventListener('keydown', handleInput);
      window.removeEventListener('keyup', handleInput);
    };
  }, [handleInput]);

  // 窓の選択が外れると keyup が届かないので、押していたキーを全て離した扱いにする
  useEffect(() => {
    if (gameState !== 'playing') return;
    window.addEventListener('blur', releaseInputs);
    return () => window.removeEventListener('blur', releaseInputs);
  }, [gameState, releaseInputs]);

  // ゲームループ
  useEffect(() => {
    if (gameState !== 'playing') return;

    const uiStateRef = { current: uiState };
    const planFrame = createFramePacer();
    const playSound = (name: string) => {
      if (name === 'warning') {
        audio.current.playWarningSiren();
      } else {
        audio.current.play(name);
      }
    };

    /** 1回分の更新を行う。ゲームが終わったら true を返す */
    const update = (now: number): boolean => {
      const { weaponType, power, spreadTime } = uiStateRef.current;
      if (isShooting(gameData.current.keys, gameData.current.input)) {
        fireShot(gameData.current, now, weaponType, power, spreadTime, audio.current);
      }
      const result = updateFrame(Math.random, gameData.current, uiStateRef.current, now, playSound);
      uiStateRef.current = result.uiState;
      if (result.event !== 'gameover' && result.event !== 'ending') return false;

      setGameState(result.event);
      handleGameEnd(result.event, gameData.current, now, result.uiState, testMode, audio.current, setNewAchievements);
      return true;
    };

    const loop = (timestamp: number) => {
      const plan = planFrame(timestamp);
      skippedMs.current += plan.skippedMs;
      const now = gameNow();
      for (let remaining = plan.updates - 1; remaining >= 0; remaining--) {
        // まとめて更新するときは、それぞれの更新の時刻を1回分ずつずらす
        if (update(now - remaining * UPDATE_INTERVAL_MS)) break;
      }

      if (plan.updates > 0) {
        setUiState(uiStateRef.current);
        forceRender();
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);

  // SHOT ボタンを押した・離した。押した瞬間に1回撃ち、続きはゲームループが撃つ
  const handleTouchShoot = useCallback((isDown: boolean) => {
    gameData.current.input.shoot = isDown;
    if (isDown) fireShot(gameData.current, gameNow(), selectedWeapon, uiState.power, uiState.spreadTime, audio.current);
  }, [selectedWeapon, uiState.power, uiState.spreadTime, gameNow]);

  // タッチ移動
  const handleTouchMove = useCallback((dx: number, dy: number) => {
    Object.assign(gameData.current.input, { dx, dy });
  }, []);

  return {
    gameState,
    setGameState,
    uiState,
    gameData,
    /** ゲームの中の時刻。描画で「いま」と比べるときに使う */
    now: gameNow(),
    startGame,
    startPractice,
    togglePause,
    showsTouchControls: touchControls.isShown,
    toggleTouchControls: touchControls.toggle,
    handleTouchCharge,
    handleTouchShoot,
    handleTouchMove,
    selectedWeapon,
    setSelectedWeapon,
    selectedDifficulty,
    setSelectedDifficulty,
    newAchievements,
    testMode,
  };
}
