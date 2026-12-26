/**
 * プレイ画面コンポーネント
 *
 * SVG 描画、HUD、エフェクトを含むゲームプレイ画面。
 */
import React from 'react';
import { CONFIG } from '../../domain/config';
import { GAME_STATE } from '../../domain/constants';
import { geometryDomain } from '../../domain/services/geometry-service';
import { DangerVignette, NearMissRenderer, ParticlesRenderer, ScorePopupsRenderer } from '../renderers/EffectRenderers';
import { EntityFilterDefs, PlayerRenderer, RampRenderer } from '../renderers/EntityRenderers';
import { BuildingRenderer, CloudRenderer } from '../renderers/EnvironmentRenderers';
import { CountdownOverlay, UIOverlay } from '../renderers/UiOverlays';
import { SpeedLinesRenderer } from '../renderers/SpeedLinesRenderer';
import { PlayerTrailRenderer } from '../renderers/PlayerTrailRenderer';
import { ComboTintRenderer } from '../renderers/ComboTintRenderer';
import { cameraZoomForSpeed } from '../../domain/services/camera-zoom-service';
import { comboTintIntensity } from '../../domain/services/combo-tint-service';
import { squashStretch } from '../../domain/services/squash-stretch-service';
import type { SpeedLine } from '../../domain/services/speed-line-service';
import type { TrailSample } from '../../domain/services/trail-service';
import type {
  Building,
  Cloud,
  DeathState,
  EffectState,
  GameStateValue,
  NearMissEffect,
  Particle,
  Player,
  Ramp,
  ScorePopup,
} from '../../domain/types';

interface PlayScreenProps {
  readonly state: GameStateValue;
  readonly player: Player;
  readonly ramps: readonly Ramp[];
  readonly camY: number;
  readonly speed: number;
  readonly score: number;
  readonly effect: EffectState;
  readonly speedBonus: number;
  readonly combo: number;
  readonly comboTimer: number;
  readonly nearMissCount: number;
  readonly dangerLevel: number;
  readonly death: DeathState | undefined;
  readonly particles: Particle[];
  readonly jetParticles: Particle[];
  readonly scorePopups: ScorePopup[];
  readonly nearMissEffects: NearMissEffect[];
  readonly clouds: Cloud[];
  readonly buildings: Building[];
  readonly transitionEffect: number;
  readonly countdown: number;
  readonly frameCount: number;
  /** 速度線（HIGH ランク時に画面端から流れるエフェクト） */
  readonly speedLines: readonly SpeedLine[];
  /** プレイヤー残像トレイル */
  readonly playerTrail: readonly TrailSample[];
  /** アクセシビリティ: 動きを抑制するかどうか */
  readonly reducedMotion: boolean;
}

/** プレイ画面（SVG 描画 + HUD） */
export const PlayScreen: React.FC<PlayScreenProps> = ({
  state,
  player,
  ramps,
  camY,
  speed,
  score,
  effect,
  speedBonus,
  combo,
  comboTimer,
  nearMissCount,
  dangerLevel,
  death,
  particles,
  jetParticles,
  scorePopups,
  nearMissEffects,
  clouds,
  buildings,
  transitionEffect,
  countdown,
  frameCount,
  speedLines,
  playerTrail,
  reducedMotion,
}) => {
  const { width: screenWidth, height: screenHeight } = CONFIG.screen;
  const { total: totalRamps, height: rampHeight } = CONFIG.ramp;
  const currentRamp = ramps[player.ramp] as Ramp | undefined;

  // 速度に応じたカメラズーム率（reduced-motion 時は 1.0 固定）
  const zoom = reducedMotion ? 1 : cameraZoomForSpeed(speed, CONFIG.speed.min, CONFIG.speed.max);
  // コンボティント強度（reduced-motion 時は 0 固定）
  const tint = reducedMotion ? 0 : comboTintIntensity(combo, comboTimer);
  // プレイヤーのスクワッシュ＆ストレッチ変形スケール（reduced-motion 時は変形なし）
  const squash = reducedMotion ? { scaleX: 1, scaleY: 1 } : squashStretch(player);

  // 中心基準ズーム transform
  const zoomTransform = `translate(${screenWidth / 2} ${screenHeight / 2}) scale(${zoom}) translate(${-screenWidth / 2} ${-screenHeight / 2})`;

  return (
    <>
      {state === GAME_STATE.COUNTDOWN ? <CountdownOverlay count={countdown} /> : undefined}
      <svg width="100%" height="100%" viewBox={`0 0 ${screenWidth} ${screenHeight}`} style={{ position: 'absolute', top: 0, left: 0 }}>
        <defs>
          <linearGradient id="jetGrad" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="30%" stopColor="#ffaa00" />
            <stop offset="100%" stopColor="#ff4400" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* エンティティ共通フィルタ定義（playerGlow/dangerGlow/itemGlow/enemyGlow）
            同一 SVG 内の全レンダラーが url(#...) で参照できるよう、ここで1回だけ定義する */}
        <EntityFilterDefs />
        {/* ワールド要素をズームグループで包む（中心基準ズーム） */}
        <g transform={zoomTransform}>
          <BuildingRenderer buildings={buildings} camY={camY} />
          <CloudRenderer clouds={clouds} />
          {ramps.reduce<React.ReactElement[]>((acc, ramp, index) => {
            const ry = index * rampHeight - camY;
            if (geometryDomain.isInViewport(ry, rampHeight, screenHeight)) {
              acc.push(
                <RampRenderer
                  key={index}
                  ramp={ramp}
                  index={index}
                  camY={camY}
                  frame={frameCount}
                  width={screenWidth}
                  height={rampHeight}
                  transitionEffect={index === player.ramp ? transitionEffect : 0}
                />
              );
            }
            return acc;
          }, [])}
          {/* PlayerTrailRenderer はプレイヤー背面（直前）に配置 */}
          <PlayerTrailRenderer trail={playerTrail} />
          <PlayerRenderer
            player={player}
            ramp={currentRamp}
            camY={camY}
            speed={speed}
            death={death}
            width={screenWidth}
            height={rampHeight}
            jetParticles={jetParticles}
            dangerLevel={dangerLevel}
            squash={squash}
          />
          <ParticlesRenderer particles={particles} />
          <ScorePopupsRenderer popups={scorePopups} />
          <NearMissRenderer effects={nearMissEffects} />
        </g>
        {/* 速度線はズームグループの外（画面端エフェクトのため screen 座標） */}
        <SpeedLinesRenderer lines={speedLines} />
      </svg>
      {state === GAME_STATE.PLAY || state === GAME_STATE.PAUSED ? (
        <>
          <UIOverlay
            score={score}
            speed={speed}
            player={player}
            effect={effect}
            total={totalRamps}
            speedBonus={speedBonus}
            combo={combo}
            comboTimer={comboTimer}
            nearMissCount={nearMissCount}
          />
          <DangerVignette level={dangerLevel} />
          {/* コンボティント（DangerVignette の隣） */}
          <ComboTintRenderer intensity={tint} />
        </>
      ) : undefined}
    </>
  );
};
