/**
 * ゲーム状態管理 Facade フック
 * 各サブフックを統合して一つのインターフェースとして提供する
 */
import { useState, useCallback, useRef } from 'react';
import { createPlayer } from '../../domain/entities/player';
import {
  ScreenState,
  CombatState,
  ScreenStateValue,
  RatingValue,
} from '../../domain/types/game-state';
import { GameMap, AutoMapState, Position } from '../../domain/types/world';
import { Player, PlayerClass, PlayerClassValue, InsightTypeValue, UpgradeId } from '../../domain/types/player';
import { Enemy } from '../../domain/types/enemy';
import { Item } from '../../domain/types/items';
import { SkillEffect } from '../../domain/types/skill';
import { SurveyPoint } from '../../domain/types/survey';
import { DebugState, initDebugState } from '../../infrastructure/debug/debug-service';
import { Trap, Wall } from '../../domain/types/gimmicks';
import { ComboState, createComboState } from '../../domain/services/combo-service';
import { createTimer, getElapsedTime, pauseTimer } from '../../application/services/timer-service';
import { createRunResult, RunResult } from '../../domain/services/run-result';
import { saveDeepestRecord } from '../../infrastructure/storage/record-storage';
import { GameTimer } from '../../domain/types/feedback';
import { AudioSettings } from '../../domain/types/audio';
import {
  StageNumber,
  StageRewardType,
  StageRewardHistory,
  StageConfig,
} from '../../domain/types/stage';
import { getStageConfig } from '../../domain/config/stage-config';
import type { SurveyNotice } from '../screens/SurveyNotice';
import { useSyncedState } from '../state/use-synced-state';
import { DateClockProvider } from '../../infrastructure/clock/clock-provider';
import { PausableClock } from '../../infrastructure/clock/pausable-clock';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { MathRandomProvider } from '../../infrastructure/random/random-provider';
import { applyUpgrade, drawUpgradeOffer, ensureUpgradeOffer } from '../../domain/services/upgrade-service';
import { applyInsight, ensureInsightOffer } from '../../domain/services/insight-service';
import { TipNotice, useTips } from './use-tips';
import { usePause } from './use-pause';
import { useGameSetup } from './use-game-setup';
import { useScreenTransition } from './use-screen-transition';
import { useStageManagement } from './use-stage-management';
import { useGameAudio } from './use-game-audio';
import { useBossBattle } from './use-boss-battle';

const randomProvider = new MathRandomProvider();

/**
 * ゲーム状態管理フックの戻り値型定義
 */
export interface GameState {
  // 画面状態
  screen: ScreenStateValue;
  setScreen: React.Dispatch<React.SetStateAction<ScreenStateValue>>;
  // マップ・エンティティ
  map: GameMap;
  setMap: (map: GameMap) => void;
  mapRef: React.MutableRefObject<GameMap>;
  player: Player;
  setPlayer: (player: Player | ((prev: Player) => Player)) => void;
  playerRef: React.MutableRefObject<Player>;
  enemies: Enemy[];
  setEnemies: (enemies: Enemy[] | ((prev: Enemy[]) => Enemy[])) => void;
  enemiesRef: React.MutableRefObject<Enemy[]>;
  items: Item[];
  setItems: (items: Item[] | ((prev: Item[]) => Item[])) => void;
  itemsRef: React.MutableRefObject<Item[]>;
  surveyPoints: SurveyPoint[];
  setSurveyPoints: (points: SurveyPoint[]) => void;
  surveyPointsRef: React.MutableRefObject<SurveyPoint[]>;
  /** 調査を終えた直後の知らせ */
  surveyNotice: SurveyNotice | undefined;
  setSurveyNotice: React.Dispatch<React.SetStateAction<SurveyNotice | undefined>>;
  goalPos: { x: number; y: number };
  mapState: AutoMapState;
  setMapState: React.Dispatch<React.SetStateAction<AutoMapState>>;
  debugState: DebugState;
  setDebugState: React.Dispatch<React.SetStateAction<DebugState>>;
  isGameOver: boolean;
  setIsGameOver: React.Dispatch<React.SetStateAction<boolean>>;
  combatState: CombatState;
  setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
  attackEffect: { position: Position; until: number } | undefined;
  setAttackEffect: React.Dispatch<React.SetStateAction<{ position: Position; until: number } | undefined>>;
  /** 直前に出した職業技の見た目 */
  skillEffect: SkillEffect | undefined;
  setSkillEffect: React.Dispatch<React.SetStateAction<SkillEffect | undefined>>;
  selectedClass: PlayerClassValue;
  traps: Trap[];
  setTraps: (traps: Trap[] | ((prev: Trap[]) => Trap[])) => void;
  trapsRef: React.MutableRefObject<Trap[]>;
  walls: Wall[];
  setWalls: (walls: Wall[] | ((prev: Wall[]) => Wall[])) => void;
  wallsRef: React.MutableRefObject<Wall[]>;
  pendingLevelPoints: number;
  setPendingLevelPoints: (points: number | ((prev: number) => number)) => void;
  pendingLevelPointsRef: React.MutableRefObject<number>;
  showLevelUpModal: boolean;
  setShowLevelUpModal: React.Dispatch<React.SetStateAction<boolean>>;
  timer: GameTimer;
  setTimer: React.Dispatch<React.SetStateAction<GameTimer>>;
  showHelp: boolean;
  /** ゲーム内の時計（一時停止中は進まない） */
  clock: PausableClock;
  /** 敵・罠・アイテムの ID を振る。配置とドロップで番号が重ならないよう、1つだけを使う */
  idGenerator: SequentialIdGenerator;
  /** 提示中の強化の候補 */
  upgradeOffer: readonly UpgradeId[];
  handleOpenLevelUp: () => void;
  handleUpgradeChoice: (id: UpgradeId) => void;
  /** 提示中の調査の成果 */
  insightOffer: readonly InsightTypeValue[];
  handleInsightChoice: (id: InsightTypeValue) => void;
  /** 初めて出会ったものの手がかり */
  tip: TipNotice | undefined;
  showDueTip: ReturnType<typeof useTips>['showDueTip'];
  isPaused: boolean;
  showPauseMenu: boolean;
  showTutorial: boolean;
  clearTime: number;
  setClearTime: React.Dispatch<React.SetStateAction<number>>;
  clearRating: RatingValue;
  setClearRating: React.Dispatch<React.SetStateAction<RatingValue>>;
  isNewBest: boolean;
  setIsNewBest: React.Dispatch<React.SetStateAction<boolean>>;
  audioSettings: AudioSettings;
  showAudioSettings: boolean;
  isAudioReady: boolean;
  showKeyRequiredMessage: boolean;
  setShowKeyRequiredMessage: React.Dispatch<React.SetStateAction<boolean>>;
  currentStage: StageNumber;
  stageRewards: StageRewardHistory[];
  currentStageConfig: StageConfig;
  comboStateRef: React.MutableRefObject<ComboState>;
  /** 今回の挑戦の結果を、いまの状態から作る */
  getRunResult: (cleared: boolean) => RunResult;
  handlePlayerDeath: () => void;
  // ハンドラー
  handleStartGame: () => void;
  handleClassSelect: (playerClass: PlayerClassValue) => void;
  handleSkipPrologue: () => void;
  handleRetry: () => void;
  handleGameOverRetry: () => void;
  handleBackToTitle: () => void;
  handleHelpToggle: () => void;
  handlePauseToggle: () => void;
  handleTutorialFinish: () => void;
  handleEnableAudio: () => Promise<void>;
  handleAudioSettingsToggle: () => void;
  handleMasterVolumeChange: (value: number) => void;
  handleSeVolumeChange: (value: number) => void;
  handleBgmVolumeChange: (value: number) => void;
  handleToggleMute: () => void;
  handleStageClearNext: () => void;
  handleStageStoryNext: () => void;
  handleRewardSelect: (rewardType: StageRewardType) => void;
  canChooseStageReward: (rewardType: StageRewardType) => boolean;
}

/**
 * ゲーム状態管理 Facade フック
 */
export function useGameState(): GameState {
  // 基本状態
  const [screen, setScreen] = useState<ScreenStateValue>(ScreenState.TITLE);
  const [map, setMap, mapRef] = useSyncedState<GameMap>([]);
  const [player, setPlayer, playerRef] = useSyncedState<Player>(createPlayer(0, 0));
  const [enemies, setEnemies, enemiesRef] = useSyncedState<Enemy[]>([]);
  const [items, setItems, itemsRef] = useSyncedState<Item[]>([]);
  const [surveyPoints, setSurveyPoints, surveyPointsRef] = useSyncedState<SurveyPoint[]>([]);
  const [surveyNotice, setSurveyNotice] = useState<SurveyNotice | undefined>(undefined);
  const [skillEffect, setSkillEffect] = useState<SkillEffect | undefined>(undefined);
  const [goalPos, setGoalPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [mapState, setMapState] = useState<AutoMapState>({
    exploration: [], landmarks: [], hints: [], isMapVisible: true, isFullScreen: false,
  });
  const [debugState, setDebugState] = useState<DebugState>(() => initDebugState());
  const [isGameOver, setIsGameOver] = useState(false);
  const [combatState, setCombatState] = useState<CombatState>({ lastAttackAt: 0, lastDamageAt: 0 });
  const [attackEffect, setAttackEffect] = useState<{ position: Position; until: number } | undefined>(undefined);
  const [selectedClass, setSelectedClass] = useState<PlayerClassValue>(PlayerClass.WARRIOR);
  const [traps, setTraps, trapsRef] = useSyncedState<Trap[]>([]);
  const [walls, setWalls, wallsRef] = useSyncedState<Wall[]>([]);
  const [pendingLevelPoints, setPendingLevelPoints, pendingLevelPointsRef] = useSyncedState(0);
  const [timer, setTimer] = useState<GameTimer>(() => createTimer());
  const [clearTime, setClearTime] = useState(0);
  const [clearRating, setClearRating] = useState<RatingValue>('d');
  const [isNewBest, setIsNewBest] = useState(false);
  const [showKeyRequiredMessage, setShowKeyRequiredMessage] = useState(false);
  const [currentStage, setCurrentStage] = useState<StageNumber>(1);
  const [upgradeOffer, setUpgradeOffer] = useState<readonly UpgradeId[]>([]);
  const [insightOffer, setInsightOffer] = useState<readonly InsightTypeValue[]>([]);
  const { tip, showDueTip, resetTips } = useTips();
  const [stageRewards, setStageRewards] = useState<StageRewardHistory[]>([]);

  const currentStageConfig = getStageConfig(currentStage);

  // サブフック: 一時停止（時計・重ねて出す画面）
  const [clock] = useState(() => new PausableClock(new DateClockProvider()));
  const {
    isPaused, showLevelUpModal, setShowLevelUpModal, showHelp, setShowHelp,
    showPauseMenu, showTutorial,
    startTutorialIfNeeded, handleTutorialFinish, handleHelpToggle, handlePauseToggle,
  } = usePause(screen, clock, pendingLevelPoints + player.pendingInsights > 0);

  const [idGenerator] = useState(() => new SequentialIdGenerator());

  // サブフック: ゲームセットアップ
  const { initStage } = useGameSetup({
    setMap, setPlayer, setEnemies, setItems, setTraps, setWalls,
    setPendingLevelPoints, setIsGameOver, setCombatState, setAttackEffect,
    setSkillEffect, setSurveyPoints, setSurveyNotice,
    setGoalPos, setMapState, setTimer, setShowHelp,
    setClearTime, setIsNewBest, setShowLevelUpModal,
  }, clock, idGenerator);

  const comboStateRef = useRef<ComboState>(createComboState());

  // ステージを始めた時点で、そこまで進んだことを記録する
  const startStage = useCallback<typeof initStage>((stage, playerClass, existingPlayer, existingTimer) => {
    initStage(stage, playerClass, existingPlayer, existingTimer);
    const { level, killCount } = playerRef.current;
    saveDeepestRecord(playerClass, { stage, level, killCount, cleared: false });
  }, [initStage, playerRef]);

  // 倒れた時点で時間を止め、到達点を記録する
  const handlePlayerDeath = useCallback(() => {
    setTimer(prev => pauseTimer(prev, clock.now()));
    const { level, killCount } = playerRef.current;
    saveDeepestRecord(selectedClass, { stage: currentStage, level, killCount, cleared: false });
  }, [clock, playerRef, selectedClass, currentStage]);

  // 強化の画面を開く。選ばずに閉じて開き直しても、候補は変わらない
  const handleOpenLevelUp = useCallback(() => {
    if (pendingLevelPointsRef.current + playerRef.current.pendingInsights <= 0) return;
    setUpgradeOffer(ensureUpgradeOffer(playerRef.current, upgradeOffer, randomProvider));
    setInsightOffer(ensureInsightOffer(playerRef.current, insightOffer, randomProvider));
    setShowLevelUpModal(true);
  }, [pendingLevelPointsRef, playerRef, upgradeOffer, insightOffer, setShowLevelUpModal]);

  // 調査の成果を選ぶ。残りがあれば続けて選び、なければレベルの強化へ進む
  const handleInsightChoice = useCallback((id: InsightTypeValue) => {
    if (!insightOffer.includes(id)) return;
    const learned = applyInsight(playerRef.current, id);
    setPlayer(learned);
    setInsightOffer(ensureInsightOffer(learned, [], randomProvider));
    setUpgradeOffer(ensureUpgradeOffer(learned, upgradeOffer, randomProvider));
    if (learned.pendingInsights + pendingLevelPointsRef.current <= 0) setShowLevelUpModal(false);
  }, [insightOffer, upgradeOffer, playerRef, pendingLevelPointsRef, setPlayer, setShowLevelUpModal]);

  const handleUpgradeChoice = useCallback((id: UpgradeId) => {
    if (pendingLevelPointsRef.current <= 0 || !upgradeOffer.includes(id)) return;
    const upgraded = applyUpgrade(playerRef.current, id);
    const remaining = pendingLevelPointsRef.current - 1;
    setPlayer(upgraded);
    setPendingLevelPoints(remaining);
    setUpgradeOffer(drawUpgradeOffer(upgraded, upgradeOffer, randomProvider));
    if (remaining <= 0) setShowLevelUpModal(false);
  }, [pendingLevelPointsRef, playerRef, upgradeOffer, setPlayer, setPendingLevelPoints, setShowLevelUpModal]);

  const getRunResult = (cleared: boolean): RunResult => createRunResult({
    player,
    stage: currentStage,
    cleared,
    time: cleared ? clearTime : getElapsedTime(timer, clock.now()),
    combo: comboStateRef.current,
    rewards: stageRewards,
  });

  // ゲーム初期化
  const initGame = useCallback((playerClass: PlayerClassValue) => {
    setCurrentStage(1);
    setStageRewards([]);
    comboStateRef.current = createComboState();
    setUpgradeOffer([]);
    setInsightOffer([]);
    resetTips();
    startStage(1, playerClass);
    startTutorialIfNeeded();
  }, [startStage, startTutorialIfNeeded, resetTips]);

  // サブフック: 画面遷移
  const screenTransition = useScreenTransition({
    setScreen, setSelectedClass, setIsGameOver,
    setCurrentStage, setStageRewards, selectedClass, initGame,
  });

  // サブフック: ステージ管理
  const stageManagement = useStageManagement({
    currentStage, setCurrentStage, setStageRewards,
    setScreen, playerRef, setPlayer, selectedClass, timer, initStage: startStage,
  });

  // サブフック: 音声管理
  const isBossBattle = useBossBattle(screen, enemies, player);
  const audio = useGameAudio(screen, currentStage, isBossBattle);

  return {
    screen, setScreen,
    map, setMap, mapRef,
    player, setPlayer, playerRef,
    enemies, setEnemies, enemiesRef,
    items, setItems, itemsRef,
    surveyPoints, setSurveyPoints, surveyPointsRef, surveyNotice, setSurveyNotice,
    goalPos, mapState, setMapState,
    debugState, setDebugState,
    isGameOver, setIsGameOver,
    combatState, setCombatState,
    attackEffect, setAttackEffect, skillEffect, setSkillEffect,
    selectedClass,
    traps, setTraps, trapsRef,
    walls, setWalls, wallsRef,
    pendingLevelPoints, setPendingLevelPoints, pendingLevelPointsRef,
    showLevelUpModal, setShowLevelUpModal,
    timer, setTimer,
    clock, idGenerator, upgradeOffer, handleOpenLevelUp, handleUpgradeChoice,
    insightOffer, handleInsightChoice, tip, showDueTip, isPaused, showPauseMenu, showTutorial,
    showHelp, clearTime, setClearTime,
    clearRating, setClearRating,
    isNewBest, setIsNewBest,
    audioSettings: audio.audioSettings,
    showAudioSettings: audio.showAudioSettings,
    isAudioReady: audio.isAudioReady,
    showKeyRequiredMessage, setShowKeyRequiredMessage,
    currentStage, stageRewards, currentStageConfig,
    comboStateRef, getRunResult, handlePlayerDeath,
    // 画面遷移ハンドラー
    handleStartGame: screenTransition.handleStartGame,
    handleClassSelect: screenTransition.handleClassSelect,
    handleSkipPrologue: screenTransition.handleSkipPrologue,
    handleRetry: screenTransition.handleRetry,
    handleGameOverRetry: screenTransition.handleGameOverRetry,
    handleBackToTitle: screenTransition.handleBackToTitle,
    handleHelpToggle, handlePauseToggle, handleTutorialFinish,
    // 音声ハンドラー
    handleEnableAudio: audio.handleEnableAudio,
    handleAudioSettingsToggle: audio.handleAudioSettingsToggle,
    handleMasterVolumeChange: audio.handleMasterVolumeChange,
    handleSeVolumeChange: audio.handleSeVolumeChange,
    handleBgmVolumeChange: audio.handleBgmVolumeChange,
    handleToggleMute: audio.handleToggleMute,
    // ステージハンドラー
    handleStageClearNext: stageManagement.handleStageClearNext,
    handleStageStoryNext: stageManagement.handleStageStoryNext,
    handleRewardSelect: stageManagement.handleRewardSelect,
    canChooseStageReward: stageManagement.canChooseStageReward,
  };
}
