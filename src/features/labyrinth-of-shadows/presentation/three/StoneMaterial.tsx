/* eslint-disable react/no-unknown-property */
import React, { createContext, useContext } from 'react';
import * as THREE from 'three';
import { applyStoneLook, STONE_DEFINES, type StoneDetail } from './stone-material';
import { getStoneMaps } from './textures/stone-maps';
import type { StoneKind } from './textures/stone-texture';

/** 石の細かさ。画質に合わせて、場面の根元で決める */
export const StoneDetailContext = createContext<StoneDetail>('plain');

interface StoneMaterialProps {
  /** 省くと、目地の無い一枚の石 */
  kind?: StoneKind;
  color?: string;
  vertexColors?: boolean;
  side?: THREE.Side;
  envMapIntensity?: number;
}

/** 石の材質 */
export function StoneMaterial({ kind = 'block', envMapIntensity = 0.15, ...rest }: StoneMaterialProps) {
  const detail = useContext(StoneDetailContext);
  return (
    <meshStandardMaterial
      key={detail}
      {...getStoneMaps(kind)}
      {...rest}
      defines={STONE_DEFINES[detail]}
      onBeforeCompile={applyStoneLook}
      roughness={1}
      metalness={0}
      envMapIntensity={envMapIntensity}
    />
  );
}
