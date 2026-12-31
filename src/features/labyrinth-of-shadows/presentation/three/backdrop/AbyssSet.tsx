/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Dust } from '../Atmosphere';
import { Flames } from '../Billboards';
import { Instances, IronMaterial, StoneMaterial } from '../Decor';
import { LightShaft } from '../HallSet';
import { createChain, createDoorFrame, createSconce } from '../models';
import { approach } from '../scene-fx';
import { ShadowFigure } from '../ShadowFigure';
import { getStoneMaps } from '../textures/stone-maps';
import { ABYSS_RADIUS as R } from './camera-path';

const [TOP, DEPTH] = [16, 110];
const TILE = 2.4;
const STAIR = { count: 520, turn: 0.082, drop: 0.17, width: 1.7, start: Math.PI / 2 + 0.2 } as const;
/** 何段ごとに、別の階への扉があるか */
const DOOR_EVERY = 34;

const stairAt = (i: number) => {
  const angle = STAIR.start + i * STAIR.turn;
  return { angle, x: Math.cos(angle), z: Math.sin(angle), y: -0.12 - i * STAIR.drop };
};

/** 中心を向く回転 */
const facingCenter = (x: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(Math.atan2(-x, -z));

const DOORS = Array.from({ length: Math.floor(STAIR.count / DOOR_EVERY) }, (_, n) => stairAt((n + 0.35) * DOOR_EVERY));
const TORCHES = DOORS.map((_, n) => stairAt((n + 0.35) * DOOR_EVERY + 4.2));
/** 下から見上げている者のいる段 */
const WATCHER = stairAt(189);

function Shaft() {
  const geometry = useMemo(() => {
    const g = new THREE.CylinderGeometry(R, R, TOP + DEPTH, 72, 1, true);
    const uv = g.attributes.uv;
    const [around, high] = [Math.round((2 * Math.PI * R) / TILE), (TOP + DEPTH) / TILE];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * high);
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[0, (TOP - DEPTH) / 2, 0]}>
      <meshStandardMaterial {...getStoneMaps('wall')} color="#c4c8d2" side={THREE.BackSide} roughness={1} envMapIntensity={0.2} />
    </mesh>
  );
}

/** 壁に沿って、どこまでも下りていく階段 */
function SpiralStair() {
  const step = useMemo(() => new THREE.BoxGeometry(STAIR.width, 0.24, 0.8), []);
  const matrices = useMemo(() => Array.from({ length: STAIR.count }, (_, i) => {
    const { angle, x, z, y } = stairAt(i);
    return new THREE.Matrix4().makeRotationY(-angle).setPosition(x * (R - STAIR.width / 2), y, z * (R - STAIR.width / 2));
  }), []);
  return <Instances geometry={step} matrices={matrices}><StoneMaterial color="#d6d2ca" /></Instances>;
}

/** 階段の途中に並ぶ、別の階への入口と松明 */
function Landings() {
  const geometries = useMemo(() => ({
    frame: createDoorFrame(), sconce: createSconce(), hole: new THREE.PlaneGeometry(1.34, 2.7),
  }), []);
  const doors = useMemo(() => DOORS.map(d => facingCenter(d.x, d.z).setPosition(d.x * (R - 0.02), d.y + 0.1, d.z * (R - 0.02))), []);
  const holes = useMemo(() => DOORS.map(d => facingCenter(d.x, d.z).setPosition(d.x * (R - 0.05), d.y + 1.45, d.z * (R - 0.05))), []);
  const sconces = useMemo(() => TORCHES.map(d => facingCenter(d.x, d.z).setPosition(d.x * (R - 0.02), d.y + 2.2, d.z * (R - 0.02))), []);
  const flames = useMemo(() => TORCHES.map(d => ({
    position: [d.x * (R - 0.27), d.y + 2.58, d.z * (R - 0.27)] as const, size: 0.75, color: '#ff8a35',
  })), []);
  return (
    <>
      <Instances geometry={geometries.frame} matrices={doors}><StoneMaterial color="#d6d2ca" /></Instances>
      <Instances geometry={geometries.hole} matrices={holes}><meshBasicMaterial color="#010102" /></Instances>
      <Instances geometry={geometries.sconce} matrices={sconces}><IronMaterial /></Instances>
      <Flames flames={flames} />
      {TORCHES.slice(0, 5).map(d => (
        <pointLight key={d.y} position={[d.x * (R - 0.6), d.y + 2.6, d.z * (R - 0.6)]} color="#ff8b3a" intensity={16} distance={12} decay={1.6} />
      ))}
    </>
  );
}

/** はるか下の階段で、同じ灯りを提げてこちらを見上げる影 */
function Watcher({ shown }: { shown: boolean }) {
  const lightRef = useRef<THREE.PointLight>(null);
  const groupRef = useRef<THREE.Group>(null);
  const at = [WATCHER.x * (R - 0.8), WATCHER.y + 0.12, WATCHER.z * (R - 0.8)] as const;
  const flames = useMemo(() => [{ position: [0.45, 1.05, 0.45] as const, size: 0.9, color: '#ffa04a' }], []);
  const glow = useRef(0);
  useFrame((_, delta) => {
    glow.current = approach(glow.current, shown ? 1 : 0, 1.4, Math.min(delta, 0.1) * 1000);
    if (lightRef.current) lightRef.current.intensity = glow.current * 34;
    if (groupRef.current) groupRef.current.visible = glow.current > 0.02;
  });
  return (
    <group position={[...at]}>
      <group ref={groupRef} rotation={[0, Math.atan2(-WATCHER.x, 1 - WATCHER.z), 0]}>
        <group rotation={[-0.35, 0, 0]}><ShadowFigure type="chaser" /></group>
        <Flames flames={flames} />
      </group>
      <pointLight ref={lightRef} position={[-WATCHER.x, 1.4, -WATCHER.z]} color="#ffa04a" distance={11} decay={1.5} intensity={0} />
    </group>
  );
}

/** 手前の廊下から見た、扉の形に開いた壁 */
const createDoorwayWall = (): THREE.BufferGeometry => {
  const shape = new THREE.Shape([[-6, 0], [6, 0], [6, 6], [-6, 6]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = new THREE.Path();
  hole.moveTo(-0.66, 0);
  hole.lineTo(-0.66, 2.05);
  hole.absarc(0, 2.05, 0.66, Math.PI, 0, true);
  hole.lineTo(0.66, 0);
  shape.holes.push(hole);
  const geometry = new THREE.ShapeGeometry(shape, 16);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
  return geometry;
};

/** 天井の見えない縦穴へ出る、扉の先の足場と通路 */
function Threshold() {
  const frame = useMemo(() => createDoorFrame(), []);
  const wall = useMemo(createDoorwayWall, []);
  useEffect(() => () => { frame.dispose(); wall.dispose(); }, [frame, wall]);
  return (
    <>
      <mesh position={[0, -0.17, R - 0.75]}><boxGeometry args={[3.4, 0.34, 1.7]} /><StoneMaterial color="#d6d2ca" /></mesh>
      <mesh geometry={frame} position={[0, 0, R - 0.03]} rotation={[0, Math.PI, 0]}><StoneMaterial color="#d6d2ca" /></mesh>
      <mesh geometry={wall} position={[0, 0, R + 0.4]}><StoneMaterial /></mesh>
      <mesh geometry={frame} position={[0, 0, R + 0.38]}><StoneMaterial color="#d6d2ca" /></mesh>
      <pointLight position={[0, 2.3, R + 3]} color="#ffb060" intensity={7} distance={9} decay={1.6} />
    </>
  );
}

function HangingChains() {
  const chain = useMemo(() => createChain(150), []);
  const matrices = useMemo(() => [[-2.4, -1.5], [2.9, -2.6], [0.6, -4.1], [-3.8, 1.2]].map(([x, z]) =>
    new THREE.Matrix4().makeScale(2.2, 38, 2.2).setPosition(x, TOP, z)), []);
  return <Instances geometry={chain} matrices={matrices}><IronMaterial /></Instances>;
}

/** 縦穴。結末と、一度抜けた後の題名に使う */
export function AbyssSet({ step, dustCount, watched }: { step: number; dustCount: number; watched: boolean }) {
  return (
    <>
      <Shaft />
      <SpiralStair />
      <Landings />
      <Threshold />
      <HangingChains />
      <group position={[0, -34, 0]}><LightShaft height={48} radius={3.6} strength={0.16} /></group>
      <pointLight position={[0, 9, 0]} color="#8fb4e8" intensity={60} distance={34} decay={1.5} />
      <pointLight position={[0, 2.6, R - 1.2]} color="#ffb060" intensity={5} distance={8} decay={1.6} />
      <pointLight position={[0, -48, 0]} color="#3d6fc0" intensity={160} distance={44} decay={1.3} />
      <Watcher shown={watched && step >= 4} />
      <Dust count={dustCount} color="#bcd0ff" strength={0.4} />
    </>
  );
}
