/* eslint-disable react/no-unknown-property */
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { CONFIG } from '../../../domain/config';
import { usePrefersReducedMotion } from '../../hooks/use-reduced-motion';
import { useWindowSize } from '../../hooks/use-window-size';
import { FaintEnvironment } from '../Atmosphere';
import { EXPOSURE, MOOD } from '../lighting-config';
import { PostFx } from '../PostFx';
import { chooseRenderScale } from '../render-scale';
import { approach } from '../scene-fx';
import { StoneDetailContext } from '../StoneMaterial';
import { useQuality } from '../use-quality';
import { AbyssSet } from './AbyssSet';
import type { BackdropProps, BackdropScene } from './Backdrop';
import { poseAt } from './camera-path';
import { CorridorSet } from './CorridorSet';

/** カメラが目標へ寄る速さ。文1行の間にほぼ着く */
const CAMERA_SPEED = 1.15;

/** 行に合わせてカメラを動かす。動きを減らす設定では、行ごとに切り替えるだけにする */
function CameraDirector({ scene, step, reducedMotion, onFrame }: {
  scene: BackdropScene; step: number; reducedMotion: boolean; onFrame: (ms: number) => void;
}) {
  const start = useMemo(() => poseAt(scene, 0), [scene]);
  const now = useRef({ at: new THREE.Vector3(...start.at), look: new THREE.Vector3(...start.look), fov: start.fov, roll: start.roll });
  const target = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, clock }, delta) => {
    onFrame(delta * 1000);
    const goal = poseAt(scene, step);
    const c = now.current;
    const rate = reducedMotion ? 1 : 1 - approach(1, 0, CAMERA_SPEED, Math.min(delta, 0.5) * 1000);
    c.at.lerp(target.set(...goal.at), rate);
    c.look.lerp(target.set(...goal.look), rate);
    c.fov += (goal.fov - c.fov) * rate;
    c.roll += (goal.roll - c.roll) * rate;

    const sway = reducedMotion ? 0 : 1;
    const shake = scene === 'timeout' ? 0.03 * sway : 0;
    const t = clock.elapsedTime;
    camera.position.set(
      c.at.x + Math.sin(t * 0.31) * 0.03 * sway,
      c.at.y + Math.sin(t * 0.9) * 0.012 * sway + Math.sin(t * 41) * shake,
      c.at.z + Math.sin(t * 0.23) * 0.05 * sway
    );
    camera.lookAt(c.look);
    camera.rotateZ(c.roll + Math.sin(t * 37) * shake * 0.4);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = c.fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

const ABYSS_FOG = { color: '#04070f', density: 0.021 } as const;

/** 題名と物語の背景 */
export default function BackdropCanvas({ scene, step = 0 }: BackdropProps) {
  const { width, height } = useWindowSize();
  const reducedMotion = usePrefersReducedMotion();
  const { quality, reportFrame } = useQuality();
  const isAbyss = scene === 'victory' || scene === 'titleCleared';
  const fog = isAbyss ? ABYSS_FOG : { color: MOOD.fog, density: MOOD.fogDensity };

  return (
    <Canvas
      dpr={chooseRenderScale(width, height, window.devicePixelRatio) * quality.renderScale}
      camera={{ fov: 70, near: 0.05, far: isAbyss ? 140 : CONFIG.render.maxDepth, position: [...poseAt(scene, 0).at] }}
      gl={{ antialias: false, toneMappingExposure: EXPOSURE }}
    >
      <fogExp2 attach="fog" args={[fog.color, fog.density]} />
      <color attach="background" args={[fog.color]} />
      <hemisphereLight color={MOOD.ambient} groundColor={MOOD.ground} intensity={MOOD.ambientIntensity} />
      <FaintEnvironment />
      <StoneDetailContext.Provider value={quality.stone}>
        {isAbyss
          ? <AbyssSet step={step} dustCount={quality.dustCount} watched={scene === 'victory'} />
          : <CorridorSet scene={scene} step={step} dustCount={quality.dustCount} />}
      </StoneDetailContext.Provider>
      <CameraDirector scene={scene} step={step} reducedMotion={reducedMotion} onFrame={reportFrame} />
      <PostFx reducedMotion={reducedMotion} fine={quality.fineEffects} />
    </Canvas>
  );
}
