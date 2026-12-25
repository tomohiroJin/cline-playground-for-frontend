/**
 * IPNE ゲームページ
 * シンプルな迷路ゲーム - タイトル→プロローグ→ゲーム→クリア の画面遷移
 */
import React, { useCallback, useRef } from 'react';
import { processLevelUp } from '../domain/entities/player';
import { ScreenState } from '../domain/types/game-state';
import { toggleDebugOption, DebugState } from '../infrastructure/debug/debug-service';
import { StatTypeValue } from '../domain/types/player';
import { PageContainer } from './IpnePage.styles';

// 画面コンポーネント
import { TitleScreen } from './screens/Title';
import { PrologueScreen } from './screens/Prologue';
import { GameScreen } from './screens/Game';
import { ClassSelectScreen, LevelUpOverlayComponent, EffectEvent } from './screens/GameModals';
import { TutorialOverlay } from './screens/Tutorial';
import { PauseMenu } from './screens/PauseMenu';
import { FloatingTextManager } from './effects/floating-text';
import { GameOverScreen } from './screens/Clear';
import { StageClearScreen } from './screens/StageClear';
import { StageStoryScreen } from './screens/StageStory';
import { StageRewardScreen } from './screens/StageReward';
import { FinalClearScreen } from './screens/FinalClear';
import { loadClassBests } from '../infrastructure/storage/record-storage';
import { getStageStory } from '../domain/config/story';

// カスタムフック
import { useGameState } from './hooks/use-game-state';
import { useGameLoop } from './hooks/use-game-loop';
import { usePlayerActions } from './hooks/use-player-actions';

/**
 * IPNE メインページコンポーネント
 */
const IpnePage: React.FC = () => {
  const state = useGameState();
  const effectQueueRef = useRef<EffectEvent[]>([]);
  const floatingTextManagerRef = useRef(new FloatingTextManager());

  // ゲームループ
  useGameLoop(state.screen, {
    mapRef: state.mapRef,
    playerRef: state.playerRef,
    enemiesRef: state.enemiesRef,
    itemsRef: state.itemsRef,
    trapsRef: state.trapsRef,
    wallsRef: state.wallsRef,
    pendingLevelPointsRef: state.pendingLevelPointsRef,
  }, {
    setPlayer: state.setPlayer,
    setEnemies: state.setEnemies,
    setItems: state.setItems,
    setTraps: state.setTraps,
    setPendingLevelPoints: state.setPendingLevelPoints,
    setCombatState: state.setCombatState,
    setMapState: state.setMapState,
    setIsGameOver: state.setIsGameOver,
    setScreen: state.setScreen,
    onPlayerDeath: state.handlePlayerDeath,
  }, effectQueueRef, state.currentStageConfig.maxLevel, floatingTextManagerRef, state.clock, state.isPaused);

  // MVP3: レベルアップ選択（ポイント制対応）
  const handleLevelUpChoice = useCallback((stat: StatTypeValue) => {
    const leveledPlayer = processLevelUp(state.player, stat);
    state.setPlayer(leveledPlayer);
    state.setPendingLevelPoints(prev => {
      const newPoints = prev - 1;
      if (newPoints <= 0) {
        state.setShowLevelUpModal(false);
      }
      return newPoints;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.player, state.setPendingLevelPoints, state.setPlayer, state.setShowLevelUpModal]);

  // レベルアップ画面を開く
  const handleOpenLevelUpModal = useCallback(() => {
    if (state.pendingLevelPoints > 0) {
      state.setShowLevelUpModal(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.pendingLevelPoints, state.setShowLevelUpModal]);

  // レベルアップ画面を閉じる
  const handleCloseLevelUpModal = useCallback(() => {
    state.setShowLevelUpModal(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.setShowLevelUpModal]);

  // マップ表示切替ハンドラー（小窓 → 全画面 → 非表示 → 小窓）
  const handleMapToggle = useCallback(() => {
    state.setMapState(prev => {
      if (!prev.isMapVisible) {
        return { ...prev, isMapVisible: true, isFullScreen: false };
      } else if (!prev.isFullScreen) {
        return { ...prev, isMapVisible: true, isFullScreen: true };
      } else {
        return { ...prev, isMapVisible: false, isFullScreen: false };
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.setMapState]);

  // デバッグオプション切替ハンドラー
  const handleDebugToggle = useCallback(
    (option: keyof Omit<DebugState, 'enabled'>) => {
      state.setDebugState(prev => toggleDebugOption(prev, option));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.setDebugState]
  );

  // プレイヤーの操作（移動・向き・攻撃）
  const { handleMove, handleTurn, handleAttack } = usePlayerActions(state, effectQueueRef, floatingTextManagerRef);

  // 画面に応じたコンテンツをレンダリング
  return (
    <PageContainer>
      {state.screen === ScreenState.TITLE && (
        <TitleScreen
          onStart={state.handleStartGame}
          audioSettings={state.audioSettings}
          showAudioSettings={state.showAudioSettings}
          isAudioReady={state.isAudioReady}
          onAudioSettingsToggle={state.handleAudioSettingsToggle}
          onMasterVolumeChange={state.handleMasterVolumeChange}
          onSeVolumeChange={state.handleSeVolumeChange}
          onBgmVolumeChange={state.handleBgmVolumeChange}
          onToggleMute={state.handleToggleMute}
          onTapToStart={state.handleEnableAudio}
        />
      )}
      {state.screen === ScreenState.CLASS_SELECT && (
        <ClassSelectScreen onSelect={state.handleClassSelect} bests={loadClassBests()} />
      )}
      {state.screen === ScreenState.PROLOGUE && <PrologueScreen onSkip={state.handleSkipPrologue} />}
      {(state.screen === ScreenState.GAME || state.screen === ScreenState.DYING) && (
        <>
          <GameScreen
            map={state.map}
            player={state.player}
            enemies={state.enemies}
            items={state.items}
            traps={state.traps}
            walls={state.walls}
            mapState={state.mapState}
            goalPos={state.goalPos}
            debugState={state.debugState}
            onMove={handleMove}
            onTurn={handleTurn}
            onAttack={handleAttack}
            onMapToggle={handleMapToggle}
            onDebugToggle={handleDebugToggle}
            attackEffect={state.attackEffect}
            lastDamageAt={state.combatState.lastDamageAt}
            timer={state.timer}
            showHelp={state.showHelp}
            onHelpToggle={state.handleHelpToggle}
            clock={state.clock}
            isPaused={state.isPaused}
            onPauseToggle={state.handlePauseToggle}
            showKeyRequiredMessage={state.showKeyRequiredMessage}
            pendingLevelPoints={state.pendingLevelPoints}
            onOpenLevelUpModal={handleOpenLevelUpModal}
            effectQueueRef={effectQueueRef}
            floatingTextManagerRef={floatingTextManagerRef}
            comboStateRef={state.comboStateRef}
            isDying={state.screen === ScreenState.DYING}
            currentStage={state.currentStage}
            maxLevel={state.currentStageConfig.maxLevel}
            stageRewards={state.stageRewards}
          />
          {state.showLevelUpModal && state.pendingLevelPoints > 0 && (
            <LevelUpOverlayComponent
              player={state.player}
              pendingPoints={state.pendingLevelPoints}
              onChoose={handleLevelUpChoice}
              onClose={handleCloseLevelUpModal}
            />
          )}
          {state.showPauseMenu && !state.showHelp && (
            <PauseMenu onResume={state.handlePauseToggle} onHelp={state.handleHelpToggle} />
          )}
          {state.showTutorial && <TutorialOverlay onFinish={state.handleTutorialFinish} />}
        </>
      )}
      {state.screen === ScreenState.STAGE_CLEAR && (
        <StageClearScreen
          stage={state.currentStage}
          playerLevel={state.player.level}
          playerHp={state.player.hp}
          playerMaxHp={state.player.maxHp}
          onNext={state.handleStageClearNext}
        />
      )}
      {state.screen === ScreenState.STAGE_STORY && (
        <StageStoryScreen
          story={getStageStory(state.currentStage)}
          onNext={state.handleStageStoryNext}
        />
      )}
      {state.screen === ScreenState.STAGE_REWARD && (
        <StageRewardScreen
          onSelect={state.handleRewardSelect}
          canChoose={state.canChooseStageReward}
        />
      )}
      {state.screen === ScreenState.FINAL_CLEAR && (
        <FinalClearScreen
          onRetry={state.handleRetry}
          onBackToTitle={state.handleBackToTitle}
          clearTime={state.clearTime}
          rating={state.clearRating}
          isNewBest={state.isNewBest}
          result={state.getRunResult(true)}
        />
      )}
      {state.screen === ScreenState.GAME_OVER && (
        <GameOverScreen
          onRetry={state.handleGameOverRetry}
          onBackToTitle={state.handleBackToTitle}
          result={state.getRunResult(false)}
        />
      )}
    </PageContainer>
  );
};

export default IpnePage;
