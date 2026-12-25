// ============================================================================
// Deep Sea Interceptor - メインゲームコンポーネント
// ============================================================================

import React from 'react';
import { STAGE_CONFIG, CONFIG, BOSS_NAMES } from '../domain/constants';
import { useDeepSeaGame } from './hooks/use-deep-sea-game';
import { PageContainer, StyledGameContainer, GameGlobalStyles } from './DeepSeaInterceptorGame.styles';
import TitleScreen from './components/TitleScreen';
import ResultScreen from './components/ResultScreen';
import PlayerSprite from './components/PlayerSprite';
import EnemySprite from './components/EnemySprite';
import BulletSprite from './components/BulletSprite';
import EnemyBulletSprite from './components/EnemyBulletSprite';
import ItemSprite from './components/ItemSprite';
import HUD from './components/HUD';
import TouchControls from './components/TouchControls';
import StageGimmicks from './components/StageGimmicks';
import BossWarning from './components/BossWarning';
import StageClearMessage from './components/StageClearMessage';
import ShockwaveRing from './components/ShockwaveRing';
import { neonGlow } from './visuals';

/** Deep Sea Interceptor メインコンポーネント */
export default function DeepSeaInterceptorGame() {
  const {
    gameState,
    setGameState,
    uiState,
    gameData,
    startGame,
    handleCharge,
    handleTouchShoot,
    handleTouchMove,
    selectedWeapon,
    setSelectedWeapon,
    selectedDifficulty,
    setSelectedDifficulty,
    newAchievements,
    testMode,
  } = useDeepSeaGame();

  const gd = gameData.current;
  const cfg = STAGE_CONFIG[uiState.stage];

  // タイトル画面
  if (gameState === 'title')
    return (
      <PageContainer>
        <GameGlobalStyles />
        <StyledGameContainer role="region" aria-label="深海シューティングゲーム画面" tabIndex={0}>
          <TitleScreen
            selectedWeapon={selectedWeapon}
            onSelectWeapon={setSelectedWeapon}
            selectedDifficulty={selectedDifficulty}
            onSelectDifficulty={setSelectedDifficulty}
            testMode={testMode}
            highScore={uiState.highScore}
            onStart={startGame}
          />
        </StyledGameContainer>
      </PageContainer>
    );

  // リザルト画面（ゲームオーバー/エンディング共通）
  if (gameState === 'gameover' || gameState === 'ending') {
    return (
      <PageContainer>
        <StyledGameContainer>
          <ResultScreen
            isCleared={gameState === 'ending'}
            uiState={uiState}
            playTime={Date.now() - (gd.gameStartTime || Date.now())}
            newAchievements={newAchievements}
            onRetry={startGame}
            onBackToTitle={() => setGameState('title')}
          />
        </StyledGameContainer>
      </PageContainer>
    );
  }

  // ボスを検索
  const bossEnemy = gd.enemies.find(
    e => e.enemyType === 'boss' || e.enemyType.startsWith('boss')
  );

  // グレイズフラッシュ判定（0.3秒以内）
  const showGraze = Date.now() - gd.grazeFlashTime < 300;

  // プレイ画面
  return (
    <PageContainer>
      <StyledGameContainer
        $shake={gd.screenShake > 0}
        style={{ background: `linear-gradient(180deg,${cfg.bg},#010408)` }}
        role="region"
        aria-label="深海シューティングゲーム画面"
      >
        {/* 画面フラッシュ */}
        {gd.screenFlash > 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(255,255,255,0.3)',
              pointerEvents: 'none',
              zIndex: 100,
            }}
          />
        )}

        {/* 泡 */}
        {gd.bubbles.map(b => (
          <div
            key={b.id}
            style={{
              position: 'absolute',
              left: b.x,
              top: b.y,
              width: b.size,
              height: b.size,
              borderRadius: '50%',
              border: `1px solid rgba(100,170,200,${b.opacity})`,
            }}
          />
        ))}

        {/* 環境ギミック表示 */}
        <StageGimmicks gd={gd} gimmick={cfg.gimmick} />

        {/* HUD */}
        <HUD
          uiState={uiState}
          stageName={cfg.name}
          bossEnemy={bossEnemy}
          showGraze={showGraze}
          testMode={testMode}
        />

        {/* エンティティ */}
        <PlayerSprite
          x={gd.player.x}
          y={gd.player.y}
          opacity={gd.invincible && Math.floor(Date.now() / 100) % 2 === 0 ? 0.5 : 1}
          shield={Date.now() < uiState.shieldEndTime}
        />
        {gd.bullets.map(b => (
          <BulletSprite key={b.id} bullet={b} />
        ))}
        {gd.enemies.map(e => (
          <EnemySprite key={e.id} enemy={e} />
        ))}
        {gd.enemyBullets.map(b => (
          <EnemyBulletSprite key={b.id} bullet={b} />
        ))}
        {gd.items.map(i => (
          <ItemSprite key={i.id} item={i} />
        ))}
        {gd.particles.map(p => (
          <div
            key={p.id}
            style={{
              position: 'absolute',
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              borderRadius: '50%',
              background: p.color,
              opacity: p.life / p.maxLife,
              filter: neonGlow(p.color, 'soft'),
            }}
          />
        ))}

        {/* チャージバー */}
        {gd.charging && (
          <div
            style={{
              position: 'absolute',
              left: gd.player.x - 40,
              top: gd.player.y + 44,
              width: 80,
              height: 10,
              background: 'rgba(0,0,0,0.6)',
            }}
          >
            <div
              style={{
                width: `${gd.chargeLevel * 100}%`,
                height: '100%',
                background: gd.chargeLevel >= 0.8 ? '#6cf' : '#48a',
              }}
            />
          </div>
        )}

        {/* タッチコントロール */}
        <TouchControls
          onMove={handleTouchMove}
          onShoot={handleTouchShoot}
          onCharge={handleCharge}
          charging={gd.charging}
        />

        {/* WARNING表示（強化版） */}
        {gd.bossWarning && (
          <BossWarning
            bossName={BOSS_NAMES[uiState.stage] ?? 'UNKNOWN'}
            elapsed={Date.now() - gd.bossWarningStartTime}
          />
        )}

        {/* ボス撃破メッセージ */}
        {gd.bossDefeated && (
          <div
            style={{
              position: 'absolute',
              top: '40%',
              left: '50%',
              transform: 'translate(-50%,-50%)',
              color: '#6f8',
              fontSize: 28,
              fontWeight: 'bold',
              textShadow: '0 0 22px #0f0',
            }}
          >
            BOSS DEFEATED!
          </div>
        )}

        {/* ボス撃破の衝撃波リング演出 */}
        {gd.bossDefeated && (
          <ShockwaveRing x={CONFIG.canvas.width / 2} y={180} color="#ff8" />
        )}

        {/* STAGE CLEAR表示 */}
        {gd.stageClearTime > 0 && Date.now() - gd.stageClearTime < 2000 && (
          <StageClearMessage bonus={1000 * (uiState.stage - 1) + gd.maxCombo * 10 + gd.grazeCount * 5} />
        )}

        {/* CSS アニメーション */}
        <style>{`
          @keyframes blink {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
          }
        `}</style>
      </StyledGameContainer>
    </PageContainer>
  );
}
