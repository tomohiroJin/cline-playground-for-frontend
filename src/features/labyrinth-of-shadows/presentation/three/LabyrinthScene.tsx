/* eslint-disable react/no-unknown-property */
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import type { GameState } from '../../domain/types';
import type { HUDData } from '../hud-data';
import { CONFIG } from '../../domain/config';
import { CONTENT } from '../../domain/content';
import { OMENS } from '../../domain/omens';
import { findSuspectedSpot } from '../../domain/services/key-call';
import { EYE_HEIGHT } from './geometry';
import { Dust, FaintEnvironment, Mist } from './Atmosphere';
import { Decor } from './Decor';
import { planDecor } from './decor-layout';
import { ExitDoor } from './ExitDoor';
import { GuideWisps } from './GuideWisps';
import { HallSet } from './HallSet';
import { ItemMeshes } from './ItemMeshes';
import { LightPool } from './LightPool';
import { createLiveSources, createStaticSources, createTorchSources, markSuspected } from './light-sources';
import { createTorchGlow, type TorchGlow } from './torch-glow';
import { PlacedTools } from './PlacedTools';
import { WarpRift } from './WarpRift';
import { MazeSurfaces } from './MazeSurfaces';
import { NoteMeshes } from './NoteMeshes';
import { useQuality } from './use-quality';
import { createSceneFx, type SceneFx } from './scene-fx';
import { HideSpotMeshes } from './HideSpotMeshes';
import { EnemyMeshes } from './EnemyMeshes';
import { StoneDetailContext } from './StoneMaterial';
import { StoneMeshes } from './StoneMeshes';
import { GameController } from './GameController';
import { chooseRenderScale } from './render-scale';
import { PostFx } from './PostFx';
import { EXPOSURE, MOOD } from './lighting-config';
import { usePrefersReducedMotion } from '../hooks/use-reduced-motion';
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
  onNoteFound: (id: number) => void;
  alertMarkers: readonly AlertMarker[];
  /** 画面いっぱいに広げるか（タッチのボタンを出していないとき） */
  fullScreen: boolean;
}

const FRAME_STYLE: React.CSSProperties = {
  width: CONFIG.render.width, height: CONFIG.render.height, maxWidth: '100%', position: 'relative',
};
const FULL_SCREEN_STYLE: React.CSSProperties = { position: 'absolute', inset: 0 };

/** 迷宮の中身。迷路が変わらない限り作り直さない */
const MazeContents = React.memo(function MazeContents({ gameRef, dustCount, glowRef, fxRef }: {
  gameRef: React.MutableRefObject<GameState | null>;
  dustCount: number;
  glowRef: React.RefObject<TorchGlow | null>;
  fxRef: React.RefObject<SceneFx>;
}) {
  const g = gameRef.current;
  const plan = useMemo(() => (g ? planDecor(g) : null), [g]);
  const fixedSources = useMemo(() => (g ? createStaticSources(g) : []), [g]);
  const glow = useMemo(() => createTorchGlow(plan?.torches ?? []), [plan]);
  // 進行側（GameController）が毎フレーム明るさを進める
  useLayoutEffect(() => { glowRef.current = glow; }, [glow, glowRef]);
  if (!g || !plan) return null;
  return (
    <>
      <MazeSurfaces maze={g.maze} hall={g.hall} />
      <Decor plan={plan} getTorchLevel={glow.level} />
      {g.hall && <HallSet hall={g.hall} />}
      <ItemMeshes gameRef={gameRef} />
      <NoteMeshes gameRef={gameRef} />
      <ExitDoor gameRef={gameRef} />
      <GuideWisps gameRef={gameRef} />
      <PlacedTools gameRef={gameRef} />
      <WarpRift gameRef={gameRef} />
      <HideSpotMeshes gameRef={gameRef} />
      <EnemyMeshes gameRef={gameRef} fxRef={fxRef} />
      <StoneMeshes gameRef={gameRef} />
      <LightPool getSources={() => [...createTorchSources(plan, glow.level), ...markSuspected(fixedSources, findSuspectedSpot(g), g.gTime), ...createLiveSources(g)]} />
      <Mist width={g.maze[0].length} depth={g.maze.length} />
      <Dust count={dustCount} />
    </>
  );
});

/** 3D迷宮シーンのルート。<Canvas> に霧・灯り・全要素を配置 */
export function LabyrinthScene(props: LabyrinthSceneProps) {
  const { gameRef, fullScreen, throwRef } = props;
  const viewport = useWindowSize();
  const { width, height } = fullScreen ? viewport : CONFIG.render;
  // デスクトップのマウスルック（ポーズ中は無効）
  const { lookRef, bindTargetRef } = usePointerLook(!props.paused);
  const reducedMotion = usePrefersReducedMotion();
  const { quality, reportFrame } = useQuality();
  const fxRef = useRef(createSceneFx());
  const glowRef = useRef<TorchGlow | null>(null);
  const fogScale = OMENS[gameRef.current?.omen ?? 'quiet'].fog;

  // デスクトップ: ポインタロック中の左クリックで石を投げる
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && document.pointerLockElement) throwRef.current = true;
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [throwRef]);

  return (
    <div
      ref={bindTargetRef as React.RefObject<HTMLDivElement | null>}
      style={fullScreen ? FULL_SCREEN_STYLE : FRAME_STYLE}
    >
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        // hiDPI 画面での過剰な負荷を抑えるため、塗る画素の数に上限を設ける
        dpr={chooseRenderScale(width, height, window.devicePixelRatio) * quality.renderScale}
        camera={{
          fov: 75,
          near: 0.05,
          far: CONFIG.render.maxDepth,
          position: [0, EYE_HEIGHT, 0],
          // rotation 未指定だと R3F が初期化時に lookAt(0,0,0) を実行し真下向きになるため明示する
          rotation: [0, 0, 0],
        }}
        // 縁のなめらかさは EffectComposer の側で処理するので、Canvas の側では二重に掛けない
        gl={{ antialias: false, toneMappingExposure: EXPOSURE }}
      >
        <fogExp2 attach="fog" args={[MOOD.fog, MOOD.fogDensity * fogScale]} />
        <color attach="background" args={[MOOD.fog]} />
        <hemisphereLight color={MOOD.ambient} groundColor={MOOD.ground} intensity={MOOD.ambientIntensity} />
        <FaintEnvironment />
        <StoneDetailContext.Provider value={quality.stone}>
          <MazeContents gameRef={gameRef} dustCount={quality.dustCount} glowRef={glowRef} fxRef={fxRef} />
        </StoneDetailContext.Provider>
        <GameController
          {...props}
          lookRef={lookRef}
          reducedMotion={reducedMotion}
          fxRef={fxRef}
          glowRef={glowRef}
          shadows={quality.shadows}
          onFrame={reportFrame}
        />
        <PostFx reducedMotion={reducedMotion} fine={quality.fineEffects} fxRef={fxRef} />
      </Canvas>
      {/* 索敵マーカーはゲーム画面内に重ねる（ページ端では気づけないという実機FB対応） */}
      <EnemyIndicators markers={props.alertMarkers} />
    </div>
  );
}
