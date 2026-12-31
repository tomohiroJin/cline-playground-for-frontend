/* eslint-disable react/no-unknown-property */
import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { GameState } from '../../domain/types';
import type { HUDData } from '../hud-data';
import { CONTENT } from '../../domain/content';
import { createAdvanceGame } from '../../application/game-tick';
import { audioService } from '../../infrastructure/audio-service';
import { readInput } from '../read-input';
import { cameraYaw, EYE_HEIGHT } from './geometry';
import { minimapRenderer } from '../minimap-renderer';
import { isInHideSpot } from '../../domain/services/hide-spot';
import { normAngle } from '../../domain/services/geometry';
import type { AlertMarker } from '../components/EnemyIndicators';
import { clampPitch, type LookRef } from '../hooks/use-pointer-look';
import { MOOD, TORCH_DECAY, TORCH_DISTANCE, torchFlicker, torchIntensity, torchLift } from './lighting-config';

export interface GameControllerProps {
  gameRef: React.MutableRefObject<GameState | null>;
  keysRef: React.RefObject<Record<string, boolean>>;
  lookRef: React.MutableRefObject<LookRef>;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  paused: boolean;
  diff: string;
  highScores: Record<string, number>;
  onHudUpdate: (hud: HUDData) => void;
  onGameEnd: (type: keyof typeof CONTENT.stories) => void;
  throwRef: React.MutableRefObject<boolean>;
  onAlert: (marker: AlertMarker) => void;
  reducedMotion: boolean;
}

const advanceGame = createAdvanceGame(audioService);

/** HUDData の浅い比較（旧描画ループ実装と同一） */
const hudEqual = (a: HUDData, b: HUDData): boolean =>
  a.keys === b.keys && a.req === b.req && a.time === b.time && a.lives === b.lives &&
  a.maxL === b.maxL && a.hide === b.hide && a.canHide === b.canHide && a.energy === b.energy && a.eNear === b.eNear &&
  a.score === b.score && a.stamina === b.stamina && a.highScore === b.highScore &&
  a.stones === b.stones && a.sprinting === b.sprinting &&
  a.speedCharges === b.speedCharges && a.boostActive === b.boostActive;

/**
 * ゲーム進行の心臓部。useFrame（R3FのrAF）で毎フレーム:
 * 1) マウスルック蓄積を角度へ反映 2) advanceGame でロジック更新
 * 3) カメラを player に同期 4) トーチ揺らぎ 5) HUD/ミニマップ更新
 */
export function GameController(props: GameControllerProps) {
  const {
    gameRef, keysRef, lookRef, minimapCanvasRef, paused, diff, highScores,
    onHudUpdate, onGameEnd, throwRef, onAlert,
  } = props;
  const { camera } = useThree();
  const torchRef = useRef<THREE.PointLight>(null);
  const prevHudRef = useRef<HUDData | null>(null);
  const endedRef = useRef(false);
  const alertIdRef = useRef(0);
  // 上下視点（ピッチ）。演出のみでゲームロジック（angle）には影響させない
  const pitchRef = useRef(0);
  // 加速キー(E)の前フレーム押下状態。長押しでの連続消費を防ぐエッジ検出用
  const prevSpeedKeyRef = useRef(false);

  useFrame(() => {
    const g = gameRef.current;
    if (!g || endedRef.current) return;

    const now = performance.now();
    const dt = Math.min(50, now - g.lastT);
    g.lastT = now;
    if (paused) return;

    // マウスルック: 蓄積分を角度へ反映して消費（dy は上下視点、可動域内にクランプ）
    if (lookRef.current.dx !== 0) {
      g.player.angle += lookRef.current.dx;
      lookRef.current.dx = 0;
    }
    if (lookRef.current.dy !== 0) {
      pitchRef.current = clampPitch(pitchRef.current + lookRef.current.dy);
      lookRef.current.dy = 0;
    }

    // 加速発動はエッジトリガー化：押した瞬間のみ発動し、長押しで効果切れ直後に連続消費しない
    const speedKeyHeld = (keysRef.current ?? {})['e'] || false;
    const input = readInput(keysRef.current ?? {}, throwRef.current, speedKeyHeld && !prevSpeedKeyRef.current);
    prevSpeedKeyRef.current = speedKeyHeld;
    throwRef.current = false;
    const result = advanceGame(g, dt, input);

    // 索敵アラートをプレイヤー相対角に変換して通知（!/? マーカーの元データ）
    for (const a of result.alerts) {
      const angle = normAngle(Math.atan2(a.y - g.player.y, a.x - g.player.x) - g.player.angle);
      onAlert({ id: ++alertIdRef.current, kind: a.kind, angle });
    }

    // カメラ同期（ロジック更新後の最新 player を反映）。
    // R3F は camera オプションに rotation が無いと初期化時に lookAt(0,0,0) を実行し
    // 真下向きのピッチが混入するため、yaw だけでなく姿勢全体を毎フレーム上書きする
    camera.position.set(g.player.x, EYE_HEIGHT, g.player.y);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitchRef.current, cameraYaw(g.player.angle), 0);

    // スプリント中は視野を広げて加速感を出す（走るが効いている体感フィードバック）
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = g.sprinting ? 84 : 75;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt / 120);
        camera.updateProjectionMatrix();
      }
    }

    // トーチ点光源をカメラの上へ。フリッカ・強度は lighting-config に委譲
    if (torchRef.current) {
      const flicker = torchFlicker(g.gTime / 1000);
      torchRef.current.position.set(g.player.x, EYE_HEIGHT + torchLift(pitchRef.current), g.player.y);
      torchRef.current.intensity = torchIntensity(flicker, props.reducedMotion, pitchRef.current);
    }

    if (result.status !== 'playing') {
      endedRef.current = true;
      onGameEnd(result.status);
      return;
    }

    // ミニマップ更新（既存 minimapRenderer をそのまま利用）
    const minimapCtx = minimapCanvasRef.current?.getContext('2d');
    if (minimapCtx) {
      minimapRenderer.render(minimapCtx, {
        maze: g.maze, player: g.player, exit: g.exit, hideSpots: g.hideSpots, items: g.items, enemies: g.enemies,
        keys: g.keys, reqKeys: g.reqKeys, explored: g.explored, time: g.gTime / 1000,
        enemyReveal: g.enemyRevealTimer > 0,
      });
    }

    // HUD更新（変化検知付き）
    const newHud: HUDData = {
      keys: g.keys, req: g.reqKeys, time: Math.ceil(g.time / 1000), lives: g.lives, maxL: g.maxLives,
      hide: g.hiding, canHide: isInHideSpot(g.hideSpots, g.player.x, g.player.y),
      energy: Math.round(g.energy), eNear: Math.max(0, 1 - result.closestEnemy / 7),
      score: g.score, stamina: Math.round(g.player.stamina), highScore: highScores[diff] || 0,
      stones: g.stones, sprinting: g.sprinting,
      speedCharges: g.speedCharges, boostActive: g.speedBoost > 0,
    };
    if (!prevHudRef.current || !hudEqual(newHud, prevHudRef.current)) {
      prevHudRef.current = newHud;
      onHudUpdate(newHud);
    }
  });

  // トーチは毎フレーム移動するため castShadow だと点光源の6面キューブシャドウを毎フレーム再生成し
  // 最重量の負荷になる。濃霧の暗い迷路ではキャストシャドウはほぼ視認できず、壁の凹凸は法線マップが
  // 担うため、キャストシャドウを外してフレーム予算を確保する（ガタつき対策）
  return <pointLight ref={torchRef} color={MOOD.torch} intensity={9} distance={TORCH_DISTANCE} decay={TORCH_DECAY} />;
}
