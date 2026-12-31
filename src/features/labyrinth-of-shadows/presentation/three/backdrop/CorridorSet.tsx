/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Decor, Instances, IronMaterial } from '../Decor';
import { Dust, Mist } from '../Atmosphere';
import { planDecor } from '../decor-layout';
import { Flames } from '../Billboards';
import { LightPool } from '../LightPool';
import { createStaticSources } from '../light-sources';
import { MazeSurfaces } from '../MazeSurfaces';
import { createBar, createLanternFrame, createRubble } from '../models';
import { approach } from '../scene-fx';
import { ShadowFigure } from '../ShadowFigure';
import { MOOD } from '../lighting-config';
import type { BackdropScene } from './Backdrop';
import { BARS_X, CORRIDOR_Z } from './camera-path';

/** 牢と、その先にまっすぐ伸びる廊下 */
const MAZE = [
  '1111111111111111111111',
  '1000000000000000000001',
  '1000000000000000000001',
  '1111111001111111001111',
  '1111111001111111001111',
  '1111111111111111111111',
].map(row => [...row].map(Number));
const SET = { maze: MAZE, items: [], hideSpots: [], exit: { x: 20.5, y: 1.5 }, notes: [] };

/** 出入り口の幅を残して、通路をふさぐ鉄格子 */
function CellBars() {
  const bar = useMemo(() => createBar(), []);
  const matrices = useMemo(() => {
    const fixed = Array.from({ length: 15 }, (_, i) => 1.07 + i * 0.133)
      .filter(z => z < CORRIDOR_Z - 0.42 || z > CORRIDOR_Z + 0.42)
      .map(z => new THREE.Matrix4().makeScale(1, 1.4, 1).setPosition(BARS_X, 0, z));
    // 奥へ開いたままの扉
    const door = Array.from({ length: 6 }, (_, i) =>
      new THREE.Matrix4().makeScale(1, 1.05, 1).setPosition(BARS_X + 0.06 + i * 0.13, 0, CORRIDOR_Z - 0.45 - i * 0.04));
    return [...fixed, ...door];
  }, []);
  return (
    <>
      <Instances geometry={bar} matrices={matrices} castShadow><IronMaterial /></Instances>
      {[0.35, 2.35].map(y => (
        <mesh key={y} position={[BARS_X, y, CORRIDOR_Z]} visible={y > 1}><boxGeometry args={[0.05, 0.07, 2]} /><IronMaterial /></mesh>
      ))}
    </>
  );
}

const FLOOR_LANTERN = [2.35, 0, CORRIDOR_Z + 0.35] as const;

/** 床に置かれた灯り */
function FloorLantern() {
  const frame = useMemo(() => createLanternFrame(), []);
  const lightRef = useRef<THREE.PointLight>(null);
  const flames = useMemo(() => [{ position: [FLOOR_LANTERN[0], 0.23, FLOOR_LANTERN[2]] as const, size: 0.26, color: '#ff9440' }], []);
  useEffect(() => () => frame.dispose(), [frame]);
  useFrame(({ clock }) => {
    if (lightRef.current) lightRef.current.intensity = 3 + Math.sin(clock.elapsedTime * 7) * 0.3;
  });
  return (
    <>
      <mesh geometry={frame} position={[...FLOOR_LANTERN]} scale={1.1}><IronMaterial color="#6a5a48" /></mesh>
      <Flames flames={flames} />
      <pointLight ref={lightRef} position={[FLOOR_LANTERN[0], 0.3, FLOOR_LANTERN[2]]} color={MOOD.torch} distance={7} decay={1.7} />
    </>
  );
}

/** 天井から落ち続ける石 */
function FallingStones() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => createRubble(3), []);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < STONES; i++) {
      const fall = (clock.elapsedTime * 0.55 + i * 0.377) % 1.6;
      const size = 1 + (i % 4) * 0.7;
      matrix.makeRotationFromEuler(new THREE.Euler(fall * 5 + i, fall * 3, i))
        .scale(new THREE.Vector3(size, size, size))
        .setPosition(6.6 + (i * 0.73) % 6, Math.max(0.05, 3 - 4.9 * fall * fall * 1.6), 1.2 + (i * 0.51) % 1.6);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, STONES]} frustumCulled={false}>
      <meshStandardMaterial color="#6a655d" roughness={0.95} />
    </instancedMesh>
  );
}
const STONES = 26;

/** 廊下の奥に立つ影。捕まる場面では、目の前まで来る */
function CorridorShadow({ scene, step }: { scene: BackdropScene; step: number }) {
  const ref = useRef<THREE.Group>(null);
  const isCaught = scene === 'gameover';
  useFrame(({ clock }, delta) => {
    const g = ref.current;
    if (!g) return;
    if (isCaught) {
      g.position.x = approach(g.position.x, 7.35 - step * 0.25, 2.2, Math.min(delta, 0.1) * 1000);
      return;
    }
    // ときどき闇に溶け、次に見えたときは少し近い
    const cycle = clock.elapsedTime % 22;
    g.visible = cycle < 9 || cycle > 13;
    g.position.x = cycle > 13 ? 8.4 : 10.4;
  });
  return (
    <group ref={ref} position={[isCaught ? 9.4 : 10.4, 0, CORRIDOR_Z - (isCaught ? 0 : 0.15)]} rotation={[0, -Math.PI / 2, 0]}>
      <ShadowFigure type="chaser" getRage={() => (isCaught ? 1 : 0)} />
    </group>
  );
}

const LANTERN_BY_STEP = { gameover: [8, 1.6, 0.25], timeout: [8, 2, 0.4] } as const;

/** 見ている人が持つ灯り。捕まると消えていく */
function ViewerLight({ scene, step }: { scene: BackdropScene; step: number }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(({ camera }, delta) => {
    if (!ref.current) return;
    const fading = scene === 'gameover' || scene === 'timeout' ? LANTERN_BY_STEP[scene] : undefined;
    const target = fading ? fading[Math.min(step, 2)] : scene === 'intro' ? 0.6 : 5;
    ref.current.intensity = approach(ref.current.intensity, target, 1.8, Math.min(delta, 0.1) * 1000);
    ref.current.position.set(camera.position.x, camera.position.y + 0.8, camera.position.z);
  });
  return <pointLight ref={ref} color={MOOD.torch} distance={9} decay={1.6} intensity={scene === 'intro' ? 0 : 5} />;
}

/** 石牢の廊下。題名・導入・捕まったときに使う */
export function CorridorSet({ scene, step, dustCount }: { scene: BackdropScene; step: number; dustCount: number }) {
  const plan = useMemo(() => planDecor(SET), []);
  const sources = useMemo(() => createStaticSources(SET, plan), [plan]);
  return (
    <>
      <MazeSurfaces maze={MAZE} />
      <Decor plan={plan} />
      <CellBars />
      {scene === 'intro' && <FloorLantern />}
      {scene === 'timeout' ? <FallingStones /> : <CorridorShadow scene={scene} step={step} />}
      <ViewerLight scene={scene} step={step} />
      <LightPool getSources={() => sources} />
      <Mist width={MAZE[0].length} depth={MAZE.length} />
      <Dust count={dustCount} />
    </>
  );
}
