// ============================================================================
// Deep Sea Interceptor - メインゲームコンポーネント
// ============================================================================

import React from 'react';
import {
  STAGE_CONFIG, CONFIG, BOSS_NAMES, BIOLUMINESCENCE_COLOR, STAGE_HINT_DURATION_MS, CHARGE_READY_LEVEL,
} from '../domain/constants';
import { getStageStartTime } from '../domain/stage-progression';
import type { Particle } from '../domain/types';
import { useDeepSeaGame } from './hooks/use-deep-sea-game';
import { useStageLayout } from './hooks/use-stage-layout';
import {
  PageContainer, MenuContainer, StyledGameContainer, HudLayer, PauseButton, SmallButton,
  GameGlobalStyles,
} from './DeepSeaInterceptorGame.styles';
import TitleScreen from './components/TitleScreen';
import ResultScreen from './components/ResultScreen';
import PlayerSprite from './components/PlayerSprite';
import EnemySprite from './components/EnemySprite';
import BulletSprite from './components/BulletSprite';
import EnemyBulletSprite from './components/EnemyBulletSprite';
import ItemSprite from './components/ItemSprite';
import HUD from './components/HUD';
import Darkness from './components/Darkness';
import Dialog from './components/Dialog';
import HowToPlay from './components/HowToPlay';
import TouchControls from './components/TouchControls';
import StageGimmicks from './components/StageGimmicks';
import BossWarning from './components/BossWarning';
import Stage from './components/Stage';
import StageHint from './components/StageHint';
import StageClearMessage from './components/StageClearMessage';
import ChargeImpactFlash from './components/ChargeImpactFlash';
import ShockwaveRing from './components/ShockwaveRing';
import { describeChargeLesson } from './charge-lesson-text';
import { neonGlow } from './visuals';

/** 舞台をこの倍率より小さく出す画面では、情報の文字とボタンを拡大する */
const SMALL_STAGE_SCALE = 0.7;

/** 小さい画面での、情報の文字とボタンの拡大率 */
const SMALL_STAGE_HUD_SCALE = 1.5;

/** 小さい画面での、左上の情報の左端（ホームボタンを避ける） */
const SMALL_STAGE_HUD_LEFT = 92;

/** 粒子を描く */
const renderParticle = (p: Particle) => (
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
);

/** Deep Sea Interceptor メインコンポーネント */
export default function DeepSeaInterceptorGame() {
  const {
    gameState,
    setGameState,
    uiState,
    gameData,
    now,
    startGame,
    startPractice,
    togglePause,
    showsTouchControls,
    toggleTouchControls,
    handleTouchCharge,
    handleTouchShoot,
    handleTouchMove,
    selectedWeapon,
    setSelectedWeapon,
    selectedDifficulty,
    setSelectedDifficulty,
    newAchievements,
    testMode,
  } = useDeepSeaGame();
  const layout = useStageLayout();

  const gd = gameData.current;
  const cfg = STAGE_CONFIG[uiState.stage];

  // タイトル画面
  if (gameState === 'title')
    return (
      <PageContainer>
        <GameGlobalStyles />
        <MenuContainer role="region" aria-label="深海シューティングゲーム画面" tabIndex={0}>
          <TitleScreen
            selectedWeapon={selectedWeapon}
            onSelectWeapon={setSelectedWeapon}
            selectedDifficulty={selectedDifficulty}
            onSelectDifficulty={setSelectedDifficulty}
            testMode={testMode}
            highScore={uiState.highScore}
            onStart={startGame}
          />
        </MenuContainer>
      </PageContainer>
    );

  // リザルト画面（ゲームオーバー/エンディング共通）
  if (gameState === 'gameover' || gameState === 'ending') {
    return (
      <PageContainer>
        <MenuContainer>
          <ResultScreen
            isCleared={gameState === 'ending'}
            uiState={uiState}
            livesLost={gd.livesLost}
            playTime={now - (gd.gameStartTime || now)}
            newAchievements={newAchievements}
            cause={gd.lastDamageCause}
            onPractice={startPractice}
            onRetry={startGame}
            onBackToTitle={() => setGameState('title')}
          />
        </MenuContainer>
      </PageContainer>
    );
  }

  // ボスを検索
  const bossEnemy = gd.enemies.find(
    e => e.enemyType === 'boss' || e.enemyType.startsWith('boss')
  );

  // グレイズフラッシュ判定（0.3秒以内）
  const showGraze = now - gd.grazeFlashTime < 300;

  const isSmallStage = layout.scale < SMALL_STAGE_SCALE;
  const hudScale = isSmallStage ? SMALL_STAGE_HUD_SCALE : 1;

  const pauseDialog = (
    <Dialog
      title="ポーズ中"
      primaryLabel="再開"
      onPrimary={togglePause}
      extraActions={
        <>
          <SmallButton type="button" aria-pressed={showsTouchControls} onClick={toggleTouchControls}>
            画面の操作ボタン: {showsTouchControls ? '出す' : '隠す'}
          </SmallButton>
          <SmallButton type="button" onClick={() => setGameState('title')}>
            やめてタイトルへ（記録は残りません）
          </SmallButton>
        </>
      }
    >
      <HowToPlay />
    </Dialog>
  );

  // プレイ画面
  return (
    <Stage layout={layout} overlay={gameState === 'paused' && pauseDialog}>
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
        <HudLayer
          style={{
            width: CONFIG.canvas.width / hudScale,
            height: CONFIG.canvas.height / hudScale,
            transform: `scale(${hudScale})`,
          }}
        >
          <HUD
            uiState={uiState}
            stageName={cfg.name}
            bossEnemy={bossEnemy}
            showGraze={showGraze}
            testMode={testMode}
            now={now}
            left={isSmallStage ? SMALL_STAGE_HUD_LEFT : undefined}
          />
          <PauseButton type="button" aria-label="ポーズ" onClick={togglePause}>
            Ⅱ
          </PauseButton>
        </HudLayer>

        {/* エンティティ */}
        <PlayerSprite
          x={gd.player.x}
          y={gd.player.y}
          opacity={gd.invincible && Math.floor(now / 100) % 2 === 0 ? 0.5 : 1}
          shield={now < uiState.shieldEndTime}
          isChargeReady={gd.charging && gd.chargeLevel >= CHARGE_READY_LEVEL}
        />
        {gd.bullets.map(b => (
          <BulletSprite key={b.id} bullet={b} />
        ))}
        {gd.enemies.map(e => (
          <EnemySprite key={e.id} enemy={e} now={now} />
        ))}
        {gd.enemyBullets.map(b => (
          <EnemyBulletSprite key={b.id} bullet={b} />
        ))}
        {gd.items.map(i => (
          <ItemSprite key={i.id} item={i} />
        ))}
        {gd.particles.filter(p => p.color !== BIOLUMINESCENCE_COLOR).map(renderParticle)}

        {/* 暗闇。目印になる発光プランクトンだけは、暗闇の上に描く */}
        {cfg.gimmick === 'bioluminescence' && <Darkness player={gd.player} isLit={gd.luminescence} />}
        {gd.particles.filter(p => p.color === BIOLUMINESCENCE_COLOR).map(renderParticle)}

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
                background: gd.chargeLevel >= CHARGE_READY_LEVEL ? '#6cf' : '#48a',
              }}
            />
          </div>
        )}

        {/* WARNING表示（強化版） */}
        {gd.bossWarning && (
          <BossWarning
            bossName={BOSS_NAMES[uiState.stage] ?? 'UNKNOWN'}
            elapsed={now - gd.bossWarningStartTime}
          />
        )}

        {/* 溜めた一撃が直撃した閃光 */}
        {gd.chargeImpact && <ChargeImpactFlash impact={gd.chargeImpact} now={now} />}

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
        {gd.stageClearTime > 0 && now - gd.stageClearTime < 2000 && (
          <StageClearMessage bonus={1000 * (uiState.stage - 1) + gd.maxCombo * 10 + gd.grazeCount * 5} />
        )}

        {/* 面の始まりの説明 */}
        {now - getStageStartTime(gd) < STAGE_HINT_DURATION_MS && <StageHint lines={[cfg.hint]} />}

        {/* 縦に並ぶ敵が出たときの、溜めた一撃の説明 */}
        {gd.chargeLessonTime > 0 && now - gd.chargeLessonTime < STAGE_HINT_DURATION_MS && (
          <StageHint lines={describeChargeLesson(uiState.weaponType, showsTouchControls)} />
        )}

        {/* CSS アニメーション */}
        <style>{`
          @keyframes blink {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
          }
        `}</style>
      </StyledGameContainer>

      {/* タッチコントロール */}
      {showsTouchControls && (
        <TouchControls
          top={layout.controlsTop}
          height={layout.controlsHeight}
          onMove={handleTouchMove}
          onShoot={handleTouchShoot}
          onCharge={handleTouchCharge}
          charging={gd.charging}
        />
      )}
    </Stage>
  );
}
