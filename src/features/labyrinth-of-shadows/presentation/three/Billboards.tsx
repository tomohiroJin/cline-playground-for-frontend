/* eslint-disable react/no-unknown-property */
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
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

/** 小さくなっても、火の根元の高さを変えない */
const flameMatrix = (matrix: THREE.Matrix4, { position: [x, y, z], size }: FlameSpec, level: number): THREE.Matrix4 => {
  const s = Math.max(0.0001, size * level);
  return matrix.makeScale(s, s, s).setPosition(x, y - (size * (1 - level)) / 2, z);
};

interface FlamesProps {
  flames: readonly FlameSpec[];
  /** 炎の大きさの倍率（0〜1）を毎フレーム答える。省くと変わらない */
  getLevel?: (i: number) => number;
}

/** 炎をまとめて描く */
export function Flames({ flames, getLevel }: FlamesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => createBillboardGeometry(flames.map(f => f.color)), [flames]);
  const material = useShaderMaterial(FLAME_SHADER, () => ({}), { blending: THREE.AdditiveBlending });

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    flames.forEach((flame, i) => mesh.setMatrixAt(i, flameMatrix(matrix, flame, 1)));
    mesh.instanceMatrix.needsUpdate = true;
    return () => geometry.dispose();
  }, [flames, geometry]);

  const scratch = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh || !getLevel) return;
    flames.forEach((flame, i) => mesh.setMatrixAt(i, flameMatrix(scratch, flame, getLevel(i))));
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (flames.length === 0) return null;
  return <instancedMesh ref={meshRef} args={[geometry, material, flames.length]} frustumCulled={false} />;
}
