/* eslint-disable react/no-unknown-property */
import React, { useEffect } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import type { GameState } from '../../domain/types';
import type { HUDData } from '../hud-data';
import { CONFIG } from '../../domain/config';
import { CONTENT } from '../../domain/content';
import { EYE_HEIGHT } from './geometry';
import { MazeWalls } from './MazeWalls';
import { FloorCeiling } from './FloorCeiling';
import { ItemMeshes } from './ItemMeshes';
import { ExitMesh } from './ExitMesh';
import { HideSpotMeshes } from './HideSpotMeshes';
import { EnemyMeshes } from './EnemyMeshes';
import { StoneMeshes } from './StoneMeshes';
import { GameController } from './GameController';
import { chooseRenderScale } from './render-scale';
import { PostFx } from './PostFx';
import { MOOD } from './lighting-config';
import { useWindowSize } from '../hooks/use-window-size';
import { usePointerLook } from '../hooks/use-pointer-look';
import { EnemyIndicators, type AlertMarker } from '../components/EnemyIndicators';

export interface LabyrinthSceneProps {
  gameRef: React.MutableRefObject<GameState | null>;
  keysRef: React.RefObject<Record<string, boolean>>;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  paused: boolean;
  diff: string;
  highScores: Record<string, number>;
  onHudUpdate: (hud: HUDData) => void;
  onGameEnd: (type: keyof typeof CONTENT.stories) => void;
  throwRef: React.MutableRefObject<boolean>;
  onAlert: (marker: AlertMarker) => void;
  alertMarkers: readonly AlertMarker[];
  /** 画面いっぱいに広げるか（タッチのボタンを出していないとき） */
  fullScreen: boolean;
}

const FRAME_STYLE: React.CSSProperties = {
  width: CONFIG.render.width, height: CONFIG.render.height, maxWidth: '100%', position: 'relative',
};
const FULL_SCREEN_STYLE: React.CSSProperties = { position: 'absolute', inset: 0 };

/** 3D迷宮シーンのルート。<Canvas> にフォグ・ライト・全要素を配置 */
export function LabyrinthScene(props: LabyrinthSceneProps) {
  const { gameRef, fullScreen } = props;
  const maze = gameRef.current?.maze ?? [];
  const size = maze.length;
  const viewport = useWindowSize();
  const { width, height } = fullScreen ? viewport : CONFIG.render;
  // デスクトップのマウスルック（ポーズ中は無効）
  const { lookRef, bindTargetRef } = usePointerLook(!props.paused);
  // prefers-reduced-motion 時は Bloom 強度を抑制する（SSR/jsdom では window/matchMedia が無いためガード）
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

  // ポインタロック中の左クリック = 石を投げる（非ロック時のクリックはロック要求に使われる）
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && document.pointerLockElement) props.throwRef.current = true;
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [props.throwRef]);

  return (
    <div
      ref={bindTargetRef as React.RefObject<HTMLDivElement | null>}
      style={fullScreen ? FULL_SCREEN_STYLE : FRAME_STYLE}
    >
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        // hiDPI 画面での過剰なフラグメント負荷（bloom/法線マップ/シャドウに倍率が乗る）を抑え、
        // フレーム時間が予算を超えて起きる間欠的なガタつきを防ぐため、塗る画素の数に上限を設ける
        dpr={chooseRenderScale(width, height, window.devicePixelRatio)}
        camera={{
          fov: 75,
          near: 0.05,
          far: CONFIG.render.maxDepth,
          position: [0, EYE_HEIGHT, 0],
          // rotation 未指定だと R3F が初期化時に lookAt(0,0,0) を実行し真下向きになるため明示する
          rotation: [0, 0, 0],
        }}
        // EffectComposer が最終描画を引き取り Canvas の MSAA はバイパスされるため、
        // ハードウェア antialias は無効化して無駄な MSAA バッファのコストを省く
        gl={{ antialias: false }}
      >
        {/* 恐怖演出＋描画距離制限を兼ねる指数フォグ。
            敵の索敵距離（5〜9セル）でプレイヤー側も敵を視認できるよう 0.14→0.11 に緩和 */}
        <fogExp2 attach="fog" args={[MOOD.fog, MOOD.fogDensity]} />
        <color attach="background" args={[MOOD.fog]} />
        {/* 環境光は控えめだが物理ベース照明準拠で床・壁が視認できる強度を確保 */}
        <ambientLight color={MOOD.ambient} intensity={MOOD.ambientIntensity} />

        {size > 0 && (
          <>
            <MazeWalls maze={maze} />
            <FloorCeiling width={maze[0].length} depth={size} />
            <ItemMeshes gameRef={gameRef} />
            <ExitMesh gameRef={gameRef} />
            <HideSpotMeshes gameRef={gameRef} />
            <EnemyMeshes gameRef={gameRef} />
            <StoneMeshes gameRef={gameRef} />
          </>
        )}
        <GameController {...props} lookRef={lookRef} reducedMotion={reducedMotion} />
        <PostFx reducedMotion={reducedMotion} />
      </Canvas>
      {/* 索敵マーカーはゲーム画面内に重ねる（ページ端では気づけないという実機FB対応） */}
      <EnemyIndicators markers={props.alertMarkers} />
    </div>
  );
}
