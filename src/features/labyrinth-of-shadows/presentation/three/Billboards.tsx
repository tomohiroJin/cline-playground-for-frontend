/* eslint-disable react/no-unknown-property */
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FLAME_SHADER } from './shaders';
import { useShaderMaterial } from './use-shader';

export interface FlameSpec {
  readonly position: readonly [number, number, number];
  readonly size: number;
  readonly color: string;
}

/** 板を1枚ずつ並べた形に、色と乱れの種を付ける */
export const createBillboardGeometry = (colors: readonly string[]): THREE.PlaneGeometry => {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const tint = new Float32Array(colors.flatMap(c => new THREE.Color(c).toArray()));
  geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(colors.map((_, i) => (i * 0.618) % 1)), 1));
  return geometry;
};

/** 炎をまとめて描く */
export function Flames({ flames }: { flames: readonly FlameSpec[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => createBillboardGeometry(flames.map(f => f.color)), [flames]);
  const material = useShaderMaterial(FLAME_SHADER, () => ({}), { blending: THREE.AdditiveBlending });

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    flames.forEach(({ position, size }, i) => {
      matrix.makeScale(size, size, size).setPosition(...position);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    return () => geometry.dispose();
  }, [flames, geometry]);

  if (flames.length === 0) return null;
  return <instancedMesh ref={meshRef} args={[geometry, material, flames.length]} frustumCulled={false} />;
}
