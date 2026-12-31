// 落ち物シューティング メインゲームコンポーネント

import React, { useState, useCallback, useEffect, useRef } from 'react';
import type { Difficulty, GameStatus } from '../domain/types';
import { CONFIG, GAME_TITLE, FLOATING_SCORE_POSITION, HIGH_SCORE_EFFECT_DURATION } from '../domain/constants';
import { DIFFICULTIES } from '../domain/difficulty';
import { stageDomain } from '../domain/stage';
import { useHeldInput } from './hooks/use-held-input';
import { useKeyboard } from './hooks/use-keyboard';
import { useIdleTimer } from './hooks/use-idle-timer';

import { useGameState } from './hooks/use-game-state';
import { useGameFlow } from './hooks/use-game-flow';
import { useGameControls } from './hooks/use-game-controls';
import { useSkillSystem } from './hooks/use-skill-system';
import { usePowerUp } from './hooks/use-power-up';
import { useGameLoop } from './hooks/use-game-loop';
import { useResponsiveSize } from './hooks/use-responsive-size';
import { useComboSystem } from './hooks/use-combo-system';
import { useScreenShake } from './hooks/use-screen-shake';
import { useTestMode } from './hooks/use-test-mode';
import { useTestModeActions } from './hooks/use-test-mode-actions';
import { useSafeTimeout } from './hooks/use-safe-timeout';
import { useDropTrails } from './hooks/use-drop-trails';
import { useHighScore } from './hooks/use-high-score';
import { useLineSettlement } from './hooks/use-line-settlement';
import { useSkillCharge } from './hooks/use-skill-charge';

import { SkillGauge } from './components/SkillGauge';
import { PowerUpIndicator } from './components/PowerUpIndicator';
import { StatusBar } from './components/StatusBar';
import { DemoScreen } from './components/Overlays';
import { GameOverlays } from './components/GameOverlays';
import { GameBoard } from './components/GameBoard';
import { RankingOverlay } from './components/RankingOverlay';
import { GameController } from './components/GameController';
import { ComboDisplay } from './components/ComboDisplay';
import { FloatingScore } from './components/FloatingScore';
import { HighScoreEffect } from './components/HighScoreEffect';
import { TestModeIndicator } from './components/TestModeIndicator';
import { TestModePanel } from './components/TestModePanel';
import { useFloatingScores } from './hooks/use-floating-scores';

import {
  PageContainer,
  Header,
  Title,
  IconButton,
  HighScore,
  HudRow,
  LandscapeLayout,
  SidePanel,
  ShakeKeyframes,
} from './FalldownShooterPage.styles';

export const FalldownShooterGame: React.FC = () => {
  const { cellSize, isLandscape } = useResponsiveSize();

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showDemo, setShowDemo] = useState<boolean>(false);
  const [showRanking, setShowRanking] = useState<boolean>(false);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [status, setStatus] = useState<GameStatus>('idle');

  const isPlaying = status === 'playing';
  const isPaused = status === 'paused';
  const isIdle = status === 'idle';

  // テストモード
  const { isTestMode } = useTestMode(status);

  // エフェクトフック
  const combo = useComboSystem(isPlaying);
  const shake = useScreenShake();
  const floatingScores = useFloatingScores();
  const [showHighScoreEffect, setShowHighScoreEffect] = useState(false);
  const { setSafeTimeout } = useSafeTimeout();

  // カスタムフック
  const gameState = useGameState();
  const { state } = gameState;

  const { highScore, saveRecord } = useHighScore(stageDomain.getRecordKey(difficulty, state.stage));
  const { stateRef, updateState } = gameState;
  const saveCurrentScore = useCallback(() => saveRecord(stateRef.current.score), [saveRecord, stateRef]);
  const charge = useSkillCharge(DIFFICULTIES[difficulty].skillChargeMultiplier, soundEnabled);
  const { trails, addTrails } = useDropTrails();

  const powerUp = usePowerUp({
    gameState,
    isPlaying,
    soundEnabled,
    scoreMultiplier: DIFFICULTIES[difficulty].scoreMultiplier,
    addCharge: charge.addCharge,
    onBomb: shake.bombShake,
  });
  const { powers, powerTimes, explosions, handlePowerUp } = powerUp;

  const controls = useGameControls({ gameState, powers, soundEnabled });
  const { playerX, moveLeft, moveRight, fire } = controls;

  // ライン消しの演出とコンボ処理
  const { lineShake } = shake;
  const { registerHit } = combo;
  const { setSkillCharge } = charge;
  const { addScore: addFloatingScore } = floatingScores;

  const handleHits = useCallback((hitCount: number) => {
    for (let i = 0; i < hitCount; i++) {
      const { count, skillBonus } = registerHit();
      const { stats } = stateRef.current;
      if (count > stats.maxCombo) updateState({ stats: { ...stats, maxCombo: count } });
      if (skillBonus > 0) {
        setSkillCharge((prev: number) => Math.min(prev + skillBonus, CONFIG.skill.maxCharge));
      }
    }
  }, [registerHit, setSkillCharge, stateRef, updateState]);

  const handleLineClear = useCallback((clearedLines: number, baseScore: number, bonusMultiplier: number) => {
    lineShake();
    handleHits(clearedLines);
    // 実際に入る点をそのまま浮かべる（色は同時消しボーナス × コンボ倍率で変わる）
    const { xOffsetRatio, xRangeRatio, yOffsetRatio, yRangeRatio } = FLOATING_SCORE_POSITION;
    const boardWidth = CONFIG.grid.width * cellSize;
    const boardHeight = CONFIG.grid.height * cellSize;
    const fx = Math.round(boardWidth * xOffsetRatio + Math.random() * boardWidth * xRangeRatio);
    const fy = Math.round(boardHeight * yOffsetRatio + Math.random() * boardHeight * yRangeRatio);
    addFloatingScore(fx, fy, baseScore, bonusMultiplier);
  }, [lineShake, handleHits, addFloatingScore, cellSize]);

  const settleLines = useLineSettlement({
    gameState,
    soundEnabled,
    difficulty,
    comboMultiplier: combo.comboState.multiplier,
    setStatus,
    saveRecord: saveCurrentScore,
    addCharge: charge.addCharge,
    onLineClear: handleLineClear,
  });

  const skill = useSkillSystem({
    gameState,
    playerX,
    soundEnabled,
    charge,
    scoreMultiplier: DIFFICULTIES[difficulty].scoreMultiplier,
    settleLines,
    onPowerUp: handlePowerUp,
    onBlast: shake.blastShake,
    onDrop: addTrails,
    onSweep: lineShake,
  });

  const flow = useGameFlow({
    gameState,
    status,
    setStatus,
    setPlayerX: controls.setPlayerX,
    resetPowers: powerUp.resetPowers,
    resetCombo: combo.resetCombo,
    setExplosions: powerUp.setExplosions,
    setLaserX: skill.setLaserX,
    setShowBlast: skill.setShowBlast,
    setSkillCharge: charge.setSkillCharge,
    setShowDemo,
    resetCooldown: controls.resetCooldown,
    soundEnabled,
    spawnTimeRef: { current: 0 } as React.MutableRefObject<number>,
    prevScoreRef: { current: 0 } as React.MutableRefObject<number>,
  });

  const { resetGame, nextStage } = flow;
  const goToTitle = () => {
    // エンドレスを途中でやめても、そこまでの点を残す（ゲームオーバーでは残し済み）
    if (stageDomain.isEndless(state.stage) && status !== 'over') saveCurrentScore();
    flow.goToTitle();
  };

  // ハイスコア更新検知
  const highScoreNotifiedRef = useRef(false);
  useEffect(() => {
    const isNewHighScore = isPlaying && state.score > 0 && highScore > 0 && state.score > highScore;
    if (isNewHighScore && !highScoreNotifiedRef.current) {
      highScoreNotifiedRef.current = true;
      setShowHighScoreEffect(true);
      setSafeTimeout(() => setShowHighScoreEffect(false), HIGH_SCORE_EFFECT_DURATION);
    }
    if (status === 'idle') {
      highScoreNotifiedRef.current = false;
    }
  }, [state.score, highScore, isPlaying, status, setSafeTimeout]);

  // ゲームオーバー時のシェイク
  const prevStatusRef = useRef<GameStatus>(status);
  useEffect(() => {
    if (status === 'over' && prevStatusRef.current !== 'over') {
      shake.gameOverShake();
    }
    prevStatusRef.current = status;
  }, [status, shake]);

  // ポーズトグル
  const togglePause = useCallback(() => {
    if (status === 'playing') {
      setStatus('paused');
    } else if (status === 'paused') {
      setStatus('playing');
    }
  }, [status, setStatus]);

  // ゲームループ（ポーズ中は停止）
  useGameLoop({
    gameState,
    isPlaying: isPlaying && !isPaused,
    powers,
    soundEnabled,
    handlePowerUp,
    difficulty,
    settleLines,
    addCharge: charge.addCharge,
    onHit: handleHits,
    onDrop: addTrails,
  });

  // 移動と射撃は、押している間くり返す（キーも画面のボタンも同じ）
  const { press, release } = useHeldInput(isPlaying, { left: moveLeft, right: moveRight, fire });

  // キーボード操作。ポーズ中は再開だけを受け取り、Space などはボタンに任せる
  useKeyboard(
    isPlaying || isPaused,
    isPlaying
      ? {
          left: () => press('left'),
          right: () => press('right'),
          fire: () => press('fire'),
          skill1: () => skill.activateSkill('laser'),
          skill2: () => skill.activateSkill('blast'),
          skill3: () => skill.activateSkill('clear'),
          pause: togglePause,
        }
      : { pause: togglePause },
    release
  );

  // アイドルタイマー
  useIdleTimer(CONFIG.demo.idleTimeout, () => setShowDemo(true), isIdle && !showDemo);

  // テストモード用操作ハンドラー
  const testModeActions = useTestModeActions({
    gameState,
    playerX,
    setSkillCharge: charge.setSkillCharge,
    setShowHighScoreEffect,
    setSafeTimeout,
  });
  const { handleFillRows, handleClearGrid, handleAddScore, handleSkillMax, handleHighScoreEffect } = testModeActions;

  // HUD部分（スキルゲージ、パワーアップ、ステータスバー、コントローラー）
  const hudContent = (
    <>
      <SkillGauge charge={charge.skillCharge} onUseSkill={skill.activateSkill} />
      <HudRow>
        <StatusBar
          stage={state.stage}
          lines={state.lines}
          linesNeeded={state.linesNeeded}
          score={state.score}
        />
        <PowerUpIndicator powers={powers} times={powerTimes} />
      </HudRow>
    </>
  );

  const controller = <GameController onPress={press} onRelease={release} />;

  // ゲーム盤面部分
  const gameBoardContent = (
    <div style={{ position: 'relative', ...shake.shakeStyle }}>
      <ComboDisplay comboState={combo.comboState} />
      <FloatingScore items={floatingScores.items} />
      <HighScoreEffect show={showHighScoreEffect} />
      <GameOverlays
        status={status}
        stage={state.stage}
        score={state.score}
        stats={state.stats}
        difficulty={difficulty}
        onDifficultyChange={setDifficulty}
        onStart={resetGame}
        onResume={togglePause}
        onTitle={goToTitle}
        onNext={nextStage}
        onRanking={() => setShowRanking(true)}
      />

      <GameBoard
        state={state}
        playerX={playerX}
        cellSize={cellSize}
        explosions={explosions}
        trails={trails}
        laserX={skill.laserX}
        showBlast={skill.showBlast}
      />
    </div>
  );

  // テストモード用デバッグパネル
  const testModePanel = isTestMode ? (
    <TestModePanel
      onFillRows={handleFillRows}
      onClearGrid={handleClearGrid}
      playerX={playerX}
      onBombShake={shake.bombShake}
      onBlastShake={shake.blastShake}
      onLineShake={shake.lineShake}
      onGameOverShake={shake.gameOverShake}
      onHighScoreEffect={handleHighScoreEffect}
      onAddScore={handleAddScore}
      onSkillMax={handleSkillMax}
      onNextStage={nextStage}
      comboCount={combo.comboState.count}
      comboMultiplier={combo.comboState.multiplier}
      skillCharge={charge.skillCharge}
      score={state.score}
      stage={state.stage}
    />
  ) : null;

  return (
    <PageContainer>
      <ShakeKeyframes />
      <TestModeIndicator isTestMode={isTestMode} />
      {showDemo && <DemoScreen onDismiss={() => setShowDemo(false)} />}
      {showRanking && <RankingOverlay onClose={() => setShowRanking(false)} />}

      <Header>
        <Title>{GAME_TITLE}</Title>
        <HighScore>High Score: {highScore}</HighScore>
        {isPlaying && (
          <IconButton onClick={togglePause} aria-label="ゲームを一時停止">
            ⏸
          </IconButton>
        )}
        <IconButton onClick={() => setSoundEnabled(s => !s)} aria-label="サウンドの切り替え">
          {soundEnabled ? '🔊' : '🔇'}
        </IconButton>
        <IconButton onClick={() => setShowDemo(true)} aria-label="ヘルプを表示">
          ❓
        </IconButton>
      </Header>

      {isLandscape ? (
        // 横向きレイアウト: ゲーム盤面 + HUD/コントローラー横並び
        <LandscapeLayout>
          {gameBoardContent}
          <SidePanel>
            {hudContent}
            {controller}
            {testModePanel}
          </SidePanel>
        </LandscapeLayout>
      ) : (
        // 縦向きレイアウト: 従来の縦積み
        <>
          {hudContent}
          {gameBoardContent}
          {controller}
          {testModePanel}
        </>
      )}
    </PageContainer>
  );
};
