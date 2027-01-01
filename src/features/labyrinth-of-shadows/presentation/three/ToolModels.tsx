/* eslint-disable react/no-unknown-property */
/** 手に持つ道具の形。台の上にあるときと、床に置いたときの両方で使う */
import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { IronMaterial } from './Decor';
import { createBell, createCandle, createCandleDish, createWard, createWardSeal } from './models';

/** 形を1回だけ作り、部品が消えるときに片付ける */
export const useModel = (create: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(create, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
};

export const glow = (color: string, strength: number): THREE.Color => new THREE.Color(color).multiplyScalar(strength);

export function CandleModel() {
  const [candle, dish] = [useModel(createCandle), useModel(createCandleDish)];
  return (
    <>
      <mesh geometry={dish}><IronMaterial color="#5a5048" /></mesh>
      <mesh geometry={candle} castShadow><meshStandardMaterial color="#a9c4f5" emissive="#2d62d8" emissiveIntensity={0.7} roughness={0.6} /></mesh>
      <mesh position={[0, 0.4, 0]} scale={[1, 2.1, 1]}><sphereGeometry args={[0.032, 10, 8]} /><meshBasicMaterial color={glow('#5f9dff', 3)} /></mesh>
    </>
  );
}

export function WardModel() {
  const [paper, seal] = [useModel(createWard), useModel(createWardSeal)];
  return (
    <>
      <mesh geometry={paper} castShadow><meshStandardMaterial color="#e8dcc0" roughness={0.9} /></mesh>
      <mesh geometry={seal}><meshBasicMaterial color={glow('#ff3a1e', 2)} /></mesh>
    </>
  );
}

export function BellModel() {
  const bell = useModel(createBell);
  return (
    <mesh geometry={bell} castShadow>
      <meshStandardMaterial color="#d8a548" metalness={0.95} roughness={0.3} emissive="#7a4a10" emissiveIntensity={0.3} side={THREE.DoubleSide} />
    </mesh>
  );
}
