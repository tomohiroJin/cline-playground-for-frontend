/* eslint-disable react/no-unknown-property */
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { Enemy, GameState } from '../../domain/types';
import type { HUDData } from '../hud-data';
import { CONTENT } from '../../domain/content';
import { createAdvanceGame } from '../../application/game-tick';
import { audioService } from '../../infrastructure/audio-service';
import { readInput } from '../read-input';
import { cameraYaw, EYE_HEIGHT } from './geometry';
import { minimapRenderer } from '../minimap-renderer';
import { OMENS } from '../../domain/omens';
import { findRouteToExit, findSuspectedSpot } from '../../domain/services/key-call';
import { isSheltered } from '../../domain/services/tools';
import { normAngle } from '../../domain/services/geometry';
import type { AlertMarker } from '../components/EnemyIndicators';
import { clampPitch, type LookRef } from '../hooks/use-pointer-look';
import { MOOD, TORCH_DECAY, TORCH_DISTANCE, torchFlicker, torchIntensity, torchLift } from './lighting-config';
import { planHideView, wakePose, walkBob, type HideView } from './camera-rig';
import { Grasp } from './Grasp';
import { Lantern } from './Lantern';
import type { TorchGlow } from './torch-glow';
import { approach, updateSceneFx, type SceneFx } from './scene-fx';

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
  onNoteFound: (id: number) => void;
  reducedMotion: boolean;
  fxRef: React.RefObject<SceneFx>;
  glowRef: React.RefObject<TorchGlow | null>;
  /** ランタンの影を落とすか */
  shadows: boolean;
  /** 前のフレームからの間隔（ms）を知らせる */
  onFrame: (frameMs: number) => void;
}

const advanceGame = createAdvanceGame(audioService);
/** 逃走中に、灯りの道しるべを引き直す間隔（ms） */
const GUIDE_INTERVAL = 1000;

/** HUDData の浅い比較（旧描画ループ実装と同一） */
const hudEqual = (a: HUDData, b: HUDData): boolean =>
  a.keys === b.keys && a.escaping === b.escaping && a.req === b.req && a.time === b.time && a.lives === b.lives &&
  a.maxL === b.maxL && a.hide === b.hide && a.canHide === b.canHide && a.energy === b.energy && a.eNear === b.eNear &&
  a.score === b.score && a.stamina === b.stamina && a.highScore === b.highScore &&
  a.stones === b.stones && a.sprinting === b.sprinting &&
  a.tool === b.tool && a.omen === b.omen && a.boostActive === b.boostActive;

/**
 * ゲーム進行の心臓部。useFrame（R3FのrAF）で毎フレーム:
 * 1) マウスルック蓄積を角度へ反映 2) advanceGame でロジック更新
 * 3) カメラを player に同期 4) トーチ揺らぎ 5) HUD/ミニマップ更新
 */
export function GameController(props: GameControllerProps) {
  const {
    gameRef, keysRef, lookRef, minimapCanvasRef, paused, diff, highScores,
    onHudUpdate, onGameEnd, throwRef, onAlert, onNoteFound, reducedMotion, fxRef, glowRef, shadows, onFrame,
  } = props;
  const { camera } = useThree();
  const torchRef = useRef<THREE.PointLight>(null);
  const prevHudRef = useRef<HUDData | null>(null);
  const endedRef = useRef(false);
  const alertIdRef = useRef(0);
  // 上下視点（ピッチ）。演出のみでゲームロジック（angle）には影響させない
  const pitchRef = useRef(0);
  // 道具のキー(E)の前フレーム押下状態。長押しでの連続使用を防ぐエッジ検出用
  const prevToolKeyRef = useRef(false);
  // カメラの演出に使う値。遊びの状態（gameRef）には混ぜない
  const rigRef = useRef({ walked: 0, turn: 0, lives: 0, hideView: null as HideView | null, guideLeft: 0 });

  // 迷宮にいる種類の分だけ、目の前に迫る影を用意しておく
  const graspTypes = useMemo(() => [...new Set(gameRef.current?.enemies.map(e => e.type))], [gameRef]);

  useFrame(() => {
    const g = gameRef.current;
    if (!g || endedRef.current) return;

    const now = performance.now();
    const frameMs = now - g.lastT;
    const dt = Math.min(50, frameMs);
    g.lastT = now;
    if (paused) return;
    onFrame(frameMs);
    const before = { x: g.player.x, y: g.player.y, angle: g.player.angle, hiding: g.hiding, keyCallsLeft: g.keyCallsLeft, escaping: g.escaping };

    // マウスルック: 蓄積分を角度へ反映して消費（dy は上下視点、可動域内にクランプ）
    if (lookRef.current.dx !== 0) {
      g.player.angle += lookRef.current.dx;
      lookRef.current.dx = 0;
    }
    if (lookRef.current.dy !== 0) {
      pitchRef.current = clampPitch(pitchRef.current + lookRef.current.dy);
      lookRef.current.dy = 0;
    }

    // 道具は押した瞬間だけ使う。長押しで、拾った次の道具まで使ってしまわない
    const toolKeyHeld = (keysRef.current ?? {})['e'] || false;
    const input = readInput(keysRef.current ?? {}, throwRef.current, toolKeyHeld && !prevToolKeyRef.current);
    prevToolKeyRef.current = toolKeyHeld;
    throwRef.current = false;
    const result = advanceGame(g, dt, input);

    // 索敵アラートをプレイヤー相対角に変換して通知（!/? マーカーの元データ）
    for (const a of result.alerts) {
      const angle = normAngle(Math.atan2(a.y - g.player.y, a.x - g.player.x) - g.player.angle);
      onAlert({ id: ++alertIdRef.current, kind: a.kind, angle });
    }

    if (result.noteFound !== undefined) onNoteFound(result.noteFound);

    const rig = rigRef.current;
    const fx = fxRef.current;
    const wasHurt = g.lives < rig.lives;
    const keyRang = g.keyCallsLeft < before.keyCallsLeft || g.escaping !== before.escaping;
    updateSceneFx(fx, { closestEnemy: result.closestEnemy, hiding: g.hiding, wasHurt, keyRang, dtMs: dt });
    if (wasHurt) {
      const toPlayer = (e: Enemy) => Math.hypot(e.x - g.player.x, e.y - g.player.y);
      fx.hurtBy = g.enemies.filter(e => e.active).reduce((a, b) => (toPlayer(b) < toPlayer(a) ? b : a)).type;
      audioService.play('grasp', 0.7);
    }
    if (keyRang) {
      glowRef.current?.blackout(g.player);
      audioService.play('snuff', 0.6);
    }
    rig.guideLeft -= dt;
    if (g.escaping && rig.guideLeft <= 0) {
      glowRef.current?.guideAlong(findRouteToExit(g));
      rig.guideLeft = GUIDE_INTERVAL;
    }
    glowRef.current?.update(g.enemies.filter(e => e.active), dt);
    rig.lives = g.lives;
    const step = Math.hypot(g.player.x - before.x, g.player.y - before.y);
    rig.walked += step;
    rig.turn = normAngle(g.player.angle - before.angle);

    if (g.hiding !== before.hiding) audioService.play('gate', 0.35);
    // 隠れた瞬間に、壁を背にして通路の側へ向き直る。その後は自由に見回せる
    if (g.hiding && !before.hiding) rig.hideView = planHideView(g.maze, g.player);
    if (g.hiding && rig.hideView && fx.hide < 0.98) {
      g.player.angle += normAngle(rig.hideView.angle - g.player.angle) * Math.min(1, dt / 90);
    }

    // カメラ同期（ロジック更新後の最新 player を反映）。
    // R3F は camera オプションに rotation が無いと初期化時に lookAt(0,0,0) を実行し
    // 真下向きのピッチが混入するため、yaw だけでなく姿勢全体を毎フレーム上書きする
    const wake = wakePose(g.gTime, reducedMotion);
    const bob = walkBob(rig.walked, reducedMotion ? 0 : approach(0, 1, 60, step * 1000));
    const shake = reducedMotion ? 0 : fx.hurt ** 2 * 0.05;
    const right = g.player.angle + Math.PI / 2;
    camera.position.set(
      g.player.x + Math.cos(right) * bob.side + (rig.hideView?.backX ?? 0) * fx.hide,
      wake.height + bob.y - fx.hide * 0.12,
      g.player.y + Math.sin(right) * bob.side + (rig.hideView?.backZ ?? 0) * fx.hide
    );
    camera.rotation.order = 'YXZ';
    camera.rotation.set(
      pitchRef.current + wake.pitch + Math.sin(now * 0.09) * shake,
      cameraYaw(g.player.angle),
      wake.roll + Math.sin(now * 0.07) * shake
    );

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
      torchRef.current.intensity = torchIntensity(flicker, reducedMotion, pitchRef.current) * fx.lantern;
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
        keys: g.keys, reqKeys: g.reqKeys, explored: g.explored, notes: g.notes, placed: g.placed, suspectedSpot: findSuspectedSpot(g), time: g.gTime / 1000,
        enemyReveal: g.enemyRevealTimer > 0,
      });
    }

    // HUD更新（変化検知付き）
    const newHud: HUDData = {
      keys: g.keys, req: g.reqKeys, escaping: g.escaping, time: Math.ceil(g.time / 1000), lives: g.lives, maxL: g.maxLives,
      hide: g.hiding, canHide: isSheltered(g),
      energy: Math.round(g.energy), eNear: Math.max(0, 1 - result.closestEnemy / 7),
      score: g.score, stamina: Math.round(g.player.stamina), highScore: highScores[diff] || 0,
      stones: g.stones, sprinting: g.sprinting,
      tool: g.tool, omen: OMENS[g.omen].name, boostActive: g.speedBoost > 0,
    };
    if (!prevHudRef.current || !hudEqual(newHud, prevHudRef.current)) {
      prevHudRef.current = newHud;
      onHudUpdate(newHud);
    }
  });

  return (
    <>
      <pointLight
        // 影の有無は材質の作り直しを伴うので、灯りごと入れ替える
        key={shadows ? 'shadow' : 'plain'}
        ref={torchRef}
        color={MOOD.torch}
        distance={TORCH_DISTANCE}
        decay={TORCH_DECAY}
        castShadow={shadows}
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.004}
        shadow-normalBias={0.03}
        shadow-camera-near={0.1}
      />
      <Lantern fxRef={fxRef} getStep={() => rigRef.current} />
      {!reducedMotion && graspTypes.map(type => <Grasp key={type} type={type} fxRef={fxRef} />)}
    </>
  );
}
