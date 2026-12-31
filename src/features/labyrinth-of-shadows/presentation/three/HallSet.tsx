/* eslint-disable react/no-unknown-property */
import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { Hall } from '../../domain/types';
import { CEILING_HEIGHT } from './maze-geometry';
import { createLanternFrame, createPlinth, createStatue } from './models';
import { IronMaterial } from './Decor';
import { StoneMaterial } from './StoneMaterial';
import { SHAFT_SHADER } from './shaders';
import { useShaderMaterial } from './use-shader';

export const MOONLIGHT = '#8fb4e8';

/** 天窓から差す光の筋。原点が床の中心 */
export function LightShaft({ height, radius, strength = 0.5 }: { height: number; radius: number; strength?: number }) {
  const material = useShaderMaterial(
    SHAFT_SHADER,
    () => ({ uColor: { value: new THREE.Color(MOONLIGHT) }, uStrength: { value: strength } }),
    { blending: THREE.AdditiveBlending, side: THREE.DoubleSide }
  );
  return (
    <mesh position={[0, height / 2, 0]} material={material}>
      <cylinderGeometry args={[radius * 0.55, radius, height, 40, 1, true]} />
    </mesh>
  );
}

/** 大広間の像と、天窓の光 */
export function HallSet({ hall }: { hall: Hall }) {
  const statue = useMemo(() => createStatue(), []);
  const plinth = useMemo(() => createPlinth(), []);
  const lantern = useMemo(() => createLanternFrame(), []);
  const center = hall.size / 2;
  return (
    <group position={[hall.x + center, 0, hall.y + center]}>
      <mesh geometry={plinth} castShadow receiveShadow><StoneMaterial color="#c9c6c0" /></mesh>
      <mesh geometry={statue} castShadow receiveShadow><StoneMaterial color="#9fa4ac" /></mesh>
      {/* 像が掲げる、火の消えた灯り */}
      <mesh geometry={lantern} position={[0.74, 4.02, 0.5]} scale={1.9}><IronMaterial /></mesh>
      <mesh position={[0, CEILING_HEIGHT.hall - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.05, 32]} />
        <meshBasicMaterial color={new THREE.Color(MOONLIGHT).multiplyScalar(2.2)} fog={false} />
      </mesh>
      {[-0.5, 0, 0.5].map(v => (
        <React.Fragment key={v}>
          <mesh position={[v, CEILING_HEIGHT.hall - 0.08, 0]}><boxGeometry args={[0.07, 0.07, 2.2]} /><meshBasicMaterial color="#04050a" /></mesh>
          <mesh position={[0, CEILING_HEIGHT.hall - 0.08, v]}><boxGeometry args={[2.2, 0.07, 0.07]} /><meshBasicMaterial color="#04050a" /></mesh>
        </React.Fragment>
      ))}
      <LightShaft height={CEILING_HEIGHT.hall} radius={2.1} />
    </group>
  );
}
