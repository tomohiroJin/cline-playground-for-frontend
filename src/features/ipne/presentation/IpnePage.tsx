/**
 * IPNE ゲームページ
 * シンプルな迷路ゲーム - タイトル→プロローグ→ゲーム→クリア の画面遷移
 */
import React, { useCallback, useRef } from 'react';
import type { TickGameStateResult } from '../application/engine/tick-game-state';
import { ScreenState } from '../domain/types/game-state';
import { toggleDebugOption, DebugState } from '../infrastructure/debug/debug-service';
import { PageContainer } from './IpnePage.styles';

// 画面コンポーネント
import { TitleScreen } from './screens/Title';
import { GameScreen } from './screens/Game';
import { ClassSelectScreen, LevelUpOverlayComponent, EffectEvent } from './screens/GameModals';
import { TutorialOverlay } from './screens/Tutorial';
import { InsightOverlay } from './screens/InsightOverlay';
import { PauseMenu } from './screens/PauseMenu';
import { FloatingTextManager } from './effects/floating-text';
import { GameOverScreen } from './screens/Clear';
import { StageClearScreen } from './screens/StageClear';
import { StorySlides } from './screens/StorySlides';
import { StageRewardScreen } from './screens/StageReward';
import { FinalClearScreen } from './screens/FinalClear';
import { loadClassBests } from '../infrastructure/storage/record-storage';
import { getPrologueStory, getStageStory } from '../domain/config/story';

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

  const { showDueTip, currentStageConfig, wallsRef } = state;
  const surveyNoticeUntil = state.surveyNotice?.until ?? 0;
  const handleTick = useCallback((result: TickGameStateResult, now: number) => {
    showDueTip({ ...result, walls: wallsRef.current, stageConfig: currentStageConfig }, now, surveyNoticeUntil);
  }, [showDueTip, wallsRef, currentStageConfig, surveyNoticeUntil]);

  // ゲームループ
  const { dispatchTickEffects } = useGameLoop(state.screen, {
    mapRef: state.mapRef,
    playerRef: state.playerRef,
    enemiesRef: state.enemiesRef,
    itemsRef: state.itemsRef,
    trapsRef: state.trapsRef,
    wallsRef: state.wallsRef,
    pendingLevelPointsRef: state.pendingLevelPointsRef,
    surveyPointsRef: state.surveyPointsRef,
  }, {
    setMap: state.setMap,
    onTick: handleTick,
    setPlayer: state.setPlayer,
    setEnemies: state.setEnemies,
    setItems: state.setItems,
    setTraps: state.setTraps,
    setPendingLevelPoints: state.setPendingLevelPoints,
    setSurveyPoints: state.setSurveyPoints,
    setSurveyNotice: state.setSurveyNotice,
    setCombatState: state.setCombatState,
    setMapState: state.setMapState,
    setIsGameOver: state.setIsGameOver,
    setScreen: state.setScreen,
    onPlayerDeath: state.handlePlayerDeath,
  }, effectQueueRef, state.currentStageConfig, floatingTextManagerRef, state.clock, state.isPaused, state.idGenerator);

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

  // プレイヤーの操作（移動・向き・攻撃・回避・技）
  const { handleMove, handleTurn, handleAttack, handleDash, handleSkill } =
    usePlayerActions(state, effectQueueRef, floatingTextManagerRef, dispatchTickEffects);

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
      {state.screen === ScreenState.PROLOGUE && (
        <StorySlides story={getPrologueStory()} onFinish={state.handleSkipPrologue} />
      )}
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
            onDash={handleDash}
            onSkill={handleSkill}
            surveyPoints={state.surveyPoints}
            surveyNotice={state.surveyNotice}
            tip={state.tip}
            skillEffect={state.skillEffect}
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
            onOpenLevelUpModal={state.handleOpenLevelUp}
            effectQueueRef={effectQueueRef}
            floatingTextManagerRef={floatingTextManagerRef}
            comboStateRef={state.comboStateRef}
            isDying={state.screen === ScreenState.DYING}
            currentStage={state.currentStage}
            maxLevel={state.currentStageConfig.maxLevel}
            stageRewards={state.stageRewards}
          />
          {state.showLevelUpModal && state.player.pendingInsights > 0 && (
            <InsightOverlay
              player={state.player}
              offer={state.insightOffer}
              onChoose={state.handleInsightChoice}
              onClose={handleCloseLevelUpModal}
            />
          )}
          {state.showLevelUpModal && state.player.pendingInsights === 0 && state.pendingLevelPoints > 0 && (
            <LevelUpOverlayComponent
              player={state.player}
              pendingPoints={state.pendingLevelPoints}
              offer={state.upgradeOffer}
              onChoose={state.handleUpgradeChoice}
              onClose={handleCloseLevelUpModal}
            />
          )}
          {state.showPauseMenu && !state.showHelp && (
            <PauseMenu player={state.player} onResume={state.handlePauseToggle} onHelp={state.handleHelpToggle} />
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
        <StorySlides
          story={getStageStory(state.currentStage, state.player.knownRecords)}
          onFinish={state.handleStageStoryNext}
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
