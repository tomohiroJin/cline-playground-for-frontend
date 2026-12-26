/**
 * Non-Brake Descent ゲーム - メインコンテナコンポーネント
 *
 * ゲームの状態管理は useGameEngine フックに委譲し、
 * gameState に応じて TitleScreen / PlayScreen / ResultScreen を切り替える。
 */
import React, { useMemo } from 'react';
import { CONFIG } from '../domain/config';
import { GAME_STATE } from '../domain/constants';
import { geometryDomain } from '../domain/services/geometry-service';
import { mathUtils } from '../domain/math-utils';
import { MobileControls } from './renderers/UiOverlays';
import { PauseButton, PauseOverlay } from './renderers/PauseOverlay';
import { useGameEngine } from './hooks/use-game-engine';
import { TitleScreen } from './screens/TitleScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ResultScreen } from './screens/ResultScreen';

type NonBrakeDescentGameProps = {
  onScoreChange?: (score: number) => void;
};

export const NonBrakeDescentGame: React.FC<NonBrakeDescentGameProps> = ({ onScoreChange }) => {
  const { width: screenWidth, height: screenHeight } = CONFIG.screen;
  const { total: totalRamps } = CONFIG.ramp;
  const engine = useGameEngine(onScoreChange);
  const { gameState, player, ramps, shake, clearAnim, isMobile, hiScore } = engine;

  // 画面振動オフセット
  const shakeOff = shake
    ? { x: mathUtils.randomRange(Math.random, -0.5, 0.5) * shake, y: mathUtils.randomRange(Math.random, -0.5, 0.5) * shake }
    : { x: 0, y: 0 };

  // 背景色
  const currentRamp = ramps[player.ramp];
  const bgColor = currentRamp ? geometryDomain.getRampColor(player.ramp).bg : '#0a0a1a';

  // 表示フラグ
  const isPaused = gameState === GAME_STATE.PAUSED;
  const isPlaying = gameState === GAME_STATE.PLAY || isPaused || gameState === GAME_STATE.DYING || gameState === GAME_STATE.COUNTDOWN;
  const showResult = gameState === GAME_STATE.OVER || gameState === GAME_STATE.CLEAR;
  const showTap = isMobile && (gameState === GAME_STATE.TITLE || gameState === GAME_STATE.OVER
    || (gameState === GAME_STATE.CLEAR && clearAnim.phase === 2));
  const showMobileControls = isMobile && (gameState === GAME_STATE.PLAY || isPaused || gameState === GAME_STATE.COUNTDOWN);

  const title = useMemo(() => 'NON-BRAKE DESCENT', []);

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        background: 'linear-gradient(180deg, #050510 0%, #101025 100%)',
        padding: isMobile ? 5 : 10, fontFamily: 'monospace',
        touchAction: 'none', userSelect: 'none', width: '100%',
      }}
    >
      <h1 style={{ color: '#00eeff', fontSize: isMobile ? 16 : 18, margin: '5px 0', textShadow: '0 0 15px #00eeff', letterSpacing: 3 }}>
        {title}
      </h1>
      <div
        onClick={isMobile ? engine.handleTap : undefined}
        style={{
          position: 'relative',
          width: isMobile ? Math.min(screenWidth, window.innerWidth - 10) : screenWidth,
          height: isMobile ? Math.min(screenHeight, window.innerHeight - 180) : screenHeight,
          background: `linear-gradient(180deg, ${bgColor} 0%, #0a0a15 100%)`,
          border: '2px solid #00ccff', borderRadius: 6, overflow: 'hidden',
          transform: `translate(${shakeOff.x}px, ${shakeOff.y}px)`,
          boxShadow: '0 0 25px rgba(0,200,255,0.25)',
        }}
      >
        {gameState === GAME_STATE.TITLE && <TitleScreen hiScore={hiScore} isMobile={isMobile} />}
        {showResult && (
          <ResultScreen
            isClear={gameState === GAME_STATE.CLEAR} death={engine.death?.type}
            points={engine.points} maxCombo={engine.maxCombo} hiScore={hiScore} godMode={engine.godMode}
            reachedRamp={player.ramp + 1} totalRamps={totalRamps}
            isNewHighScore={engine.isNewHighScore} clearAnim={clearAnim} isMobile={isMobile}
            onRetrySameCourse={engine.retrySameCourse} onTitle={engine.goToTitle}
          />
        )}
        {isPlaying && (
          <PlayScreen
            state={gameState} player={player} ramps={ramps}
            camY={engine.camY} speed={engine.speed} score={engine.score}
            effect={engine.effect} speedBonus={engine.speedBonus}
            combo={engine.combo} comboTimer={engine.comboTimer}
            nearMissCount={engine.nearMissCount} dangerLevel={engine.dangerLevel}
            death={engine.death} particles={engine.particles}
            jetParticles={engine.jetParticles} scorePopups={engine.scorePopups}
            nearMissEffects={engine.nearMissEffects} clouds={engine.clouds}
            buildings={engine.buildings} transitionEffect={engine.transitionEffect}
            countdown={engine.countdown} frameCount={engine.frameRef.current}
            speedLines={engine.speedLines}
            playerTrail={engine.playerTrail}
            reducedMotion={engine.reducedMotion}
          />
        )}
        {gameState === GAME_STATE.PLAY && <PauseButton onPause={engine.togglePause} />}
        {isPaused && <PauseOverlay isMobile={isMobile} onResume={engine.togglePause} onQuit={engine.goToTitle} />}
      </div>
      {showMobileControls ? <MobileControls touchKeys={engine.touchKeys} onTouch={engine.handleTouch} /> : undefined}
      {!isMobile ? <div style={{ marginTop: 8, color: '#556', fontSize: 10 }}>← → 移動 / Z 加速 / X ジャンプ / P ポーズ / SPACE 開始</div> : undefined}
      {showTap ? <div style={{ marginTop: 15, color: '#44ffaa', fontSize: 14 }}>タップしてスタート</div> : undefined}
    </div>
  );
};
