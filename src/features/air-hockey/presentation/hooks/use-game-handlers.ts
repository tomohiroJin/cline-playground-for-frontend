/**
 * ゲームイベントハンドラ集約 Hook
 *
 * AirHockeyGame.tsx の useCallback 群を集約する。
 * AirHockeyGame.tsx から抽出（S8-1-5）。
 */
import { useCallback } from 'react';
import { FIELDS } from '../../domain/config';
import { findCharacterById, PLAYER_CHARACTER } from '../../domain/characters';
import type { Character, GameMode, Difficulty, FieldConfig, TwoPlayerConfig } from '../../domain/types';
import { loadStoryProgress, resetStoryProgress } from '../../infrastructure/storage/story-progress-storage';
import type { StageDefinition } from '../../domain/story';
import { ALL_STAGES } from '../../domain/dialogue-data';
import { generateDailyChallenge } from '../../domain/daily-challenge';
import { getStageAssetUrls } from '../../domain/get-stage-asset-urls';
import { saveStreakRecord } from '../../infrastructure/storage/streak-record-storage';
import type { UseGameModeReturn } from './use-game-mode';
import type { UseScreenNavigationReturn } from './use-screen-navigation';
import type { UseUIOverlayStateReturn } from './use-ui-overlay-state';
import type { UseAudioManagerReturn } from './use-audio-manager';

type UseGameHandlersParams = {
  mode: UseGameModeReturn;
  nav: UseScreenNavigationReturn;
  ui: UseUIOverlayStateReturn;
  audio: UseAudioManagerReturn;
  winner: string | null;
  startGame: (fieldOverride?: FieldConfig, gameModeOverride?: GameMode) => void;
  setPreloadUrls: (urls: string[]) => void;
};

export type UseGameHandlersReturn = {
  handleSelectStage: (stage: StageDefinition) => void;
  handleScreenChange: (newScreen: 'menu' | 'game' | 'result') => void;
  handleShowAchievements: () => void;
  handleShowCharacterDex: () => void;
  handleChapterTitleComplete: () => void;
  handlePreDialogueComplete: () => void;
  handleVictoryCutInComplete: () => void;
  handleFreeStart: () => void;
  handleStoryClick: () => void;
  handleDailyChallengeClick: () => void;
  handleDailyChallengeStart: () => void;
  handleBackFromDex: () => void;
  handleBackFromStageSelect: () => void;
  handleStoryReset: () => void;
  handleBackToMenu: () => void;
  handleVsComplete: () => void;
  handleGameMenuClick: () => void;
  handlePostDialogueComplete: () => void;
  handleResultBackToMenu: () => void;
  handleExitConfirm: () => void;
  handleExitCancel: () => void;
  handleTwoPlayerClick: () => void;
  handleStartBattle: (config: TwoPlayerConfig) => void;
  handleBackToCharacterSelect: () => void;
  handlePairMatchClick: () => void;
  handlePairMatchStart: () => void;
  handlePairMatchVsComplete: () => void;
  handleBackToTeamSetup: () => void;
  handleFreeBattleCharacterConfirm: (character: Character) => void;
  handleAcceptDifficulty: (d: Difficulty) => void;
  handleBackToStageSelect: () => void;
  handleNextStage: () => void;
};

export const useGameHandlers = ({
  mode, nav, ui, audio, winner, startGame, setPreloadUrls,
}: UseGameHandlersParams): UseGameHandlersReturn => {
  const { navigateTo } = nav;

  // ── ストーリーモード ──
  const handleSelectStage = useCallback((stage: StageDefinition) => {
    mode.setCurrentStage(stage);
    const stageField = FIELDS.find(f => f.id === stage.fieldId) ?? FIELDS[0];
    mode.setDifficulty(stage.difficulty);
    mode.setField(stageField);
    mode.setWinScore(stage.winScore);
    const chars: Record<string, typeof PLAYER_CHARACTER> = {};
    const cpuChar = findCharacterById(stage.characterId);
    if (cpuChar) chars[stage.characterId] = cpuChar;
    chars['player'] = PLAYER_CHARACTER;
    setPreloadUrls(getStageAssetUrls(stage, chars));
    navigateTo(stage.chapterTitle ? 'chapterTitle' : 'preDialogue');
  }, [mode, navigateTo, setPreloadUrls]);

  // useGameLoop の setScreen callback 経由で呼ばれる（ゲーム終了時の画面遷移）
  const handleScreenChange = useCallback((newScreen: 'menu' | 'game' | 'result') => {
    if (newScreen === 'result' && mode.gameMode === 'story') {
      navigateTo('postDialogue');
    } else {
      navigateTo(newScreen);
    }
  }, [mode.gameMode, navigateTo]);

  // ── メニュー系 ──
  const handleShowAchievements = useCallback(() => { navigateTo('achievements'); }, [navigateTo]);
  const handleShowCharacterDex = useCallback(() => { navigateTo('characterDex'); }, [navigateTo]);
  const handleFreeStart = useCallback(() => { mode.setGameMode('free'); navigateTo('freeBattleCharacterSelect'); }, [mode, navigateTo]);
  const handleStoryClick = useCallback(() => { mode.setGameMode('story'); mode.setStoryProgress(loadStoryProgress()); navigateTo('stageSelect'); }, [mode, navigateTo]);
  const handleDailyChallengeClick = useCallback(() => { mode.setDailyChallenge(generateDailyChallenge(new Date())); navigateTo('daily'); }, [mode, navigateTo]);
  const handleDailyChallengeStart = useCallback(() => {
    if (!mode.dailyChallenge) return;
    const cf = FIELDS.find(f => f.id === mode.dailyChallenge!.fieldId) ?? FIELDS[0];
    mode.setDifficulty(mode.dailyChallenge.difficulty);
    mode.setField(cf);
    mode.setWinScore(mode.dailyChallenge.winScore);
    mode.setIsDailyMode(true);
    mode.setGameMode('free');
    startGame(cf);
  }, [mode, startGame]);
  const handleBackFromDex = useCallback(() => { ui.setSelectedCharacterId(undefined); navigateTo('menu'); }, [ui, navigateTo]);
  const handleBackFromStageSelect = useCallback(() => { mode.resetToFree(); navigateTo('menu'); }, [mode, navigateTo]);
  const handleStoryReset = useCallback(() => { resetStoryProgress(); mode.setStoryProgress({ clearedStages: [] }); }, [mode]);
  const handleBackToMenu = useCallback(() => { navigateTo('menu'); }, [navigateTo]);

  // ── ストーリーフロー遷移 ──
  const handleChapterTitleComplete = useCallback(() => { navigateTo('preDialogue'); }, [navigateTo]);
  const handlePreDialogueComplete = useCallback(() => { navigateTo('vsScreen'); }, [navigateTo]);
  const handleVictoryCutInComplete = useCallback(() => { navigateTo('result'); }, [navigateTo]);

  // ── VS 画面 ──
  const handleVsComplete = useCallback(() => {
    // currentStage はストーリーを離れても残るので、ストーリーのときだけ使う
    const sf = mode.gameMode === 'story' && mode.currentStage ? (FIELDS.find(f => f.id === mode.currentStage!.fieldId) ?? FIELDS[0]) : mode.field;
    startGame(sf);
  }, [mode.gameMode, mode.currentStage, mode.field, startGame]);

  // ── ゲーム中 ──
  const handleGameMenuClick = useCallback(() => { ui.setShowExitConfirm(true); }, [ui]);
  const handlePostDialogueComplete = useCallback(() => {
    if (mode.currentStage?.isChapterFinale && winner === 'player') {
      navigateTo('victoryCutIn');
    } else {
      navigateTo('result');
    }
  }, [mode.currentStage, winner, navigateTo]);
  const handleResultBackToMenu = useCallback(() => { mode.resetToFree(); navigateTo('menu'); }, [mode, navigateTo]);
  const handleExitConfirm = useCallback(() => {
    ui.setShowExitConfirm(false);
    audio.getSound().bgmStop(); mode.resetToFree(); navigateTo('menu');
  }, [ui, audio, mode, navigateTo]);
  const handleExitCancel = useCallback(() => { ui.setShowExitConfirm(false); }, [ui]);

  // ── 2P 対戦 ──
  const handleTwoPlayerClick = useCallback(() => { navigateTo('characterSelect'); }, [navigateTo]);
  const handleStartBattle = useCallback((config: TwoPlayerConfig) => {
    mode.setGameMode('2p-local');
    mode.setPlayer1Character(config.player1Character);
    mode.setPlayer2Character(config.player2Character);
    startGame(mode.field, '2p-local');
  }, [mode, startGame]);
  const handleBackToCharacterSelect = useCallback(() => { navigateTo('characterSelect'); }, [navigateTo]);

  // ── ペアマッチ（2v2）──
  const handlePairMatchClick = useCallback(() => { navigateTo('teamSetup'); }, [navigateTo]);
  const handlePairMatchStart = useCallback(() => { mode.setGameMode('2v2-local'); navigateTo('vsScreen'); }, [mode, navigateTo]);
  const handlePairMatchVsComplete = useCallback(() => { startGame(mode.field, '2v2-local'); }, [mode.field, startGame]);
  const handleBackToTeamSetup = useCallback(() => { navigateTo('teamSetup'); }, [navigateTo]);

  // ── キャラ選択 ──
  const handleFreeBattleCharacterConfirm = useCallback((character: Character) => {
    mode.setSelectedCpuCharacter(character);
    navigateTo('vsScreen');
  }, [mode, navigateTo]);

  // ── リザルト ──
  const handleAcceptDifficulty = useCallback((d: Difficulty) => { mode.setDifficulty(d); saveStreakRecord({ winStreak: 0, loseStreak: 0 }); }, [mode]);
  const handleBackToStageSelect = useCallback(() => { mode.setStoryProgress(loadStoryProgress()); navigateTo('stageSelect'); }, [mode, navigateTo]);
  const handleNextStage = useCallback(() => {
    const idx = ALL_STAGES.findIndex(s => s.id === mode.currentStage?.id);
    if (ALL_STAGES[idx + 1]) handleSelectStage(ALL_STAGES[idx + 1]);
  }, [mode.currentStage, handleSelectStage]);

  return {
    handleSelectStage, handleScreenChange,
    handleShowAchievements, handleShowCharacterDex,
    handleChapterTitleComplete, handlePreDialogueComplete, handleVictoryCutInComplete,
    handleFreeStart, handleStoryClick, handleDailyChallengeClick, handleDailyChallengeStart,
    handleBackFromDex, handleBackFromStageSelect, handleStoryReset, handleBackToMenu,
    handleVsComplete, handleGameMenuClick, handlePostDialogueComplete,
    handleResultBackToMenu, handleExitConfirm, handleExitCancel,
    handleTwoPlayerClick, handleStartBattle, handleBackToCharacterSelect,
    handlePairMatchClick, handlePairMatchStart, handlePairMatchVsComplete, handleBackToTeamSetup,
    handleFreeBattleCharacterConfirm, handleAcceptDifficulty, handleBackToStageSelect, handleNextStage,
  };
};
