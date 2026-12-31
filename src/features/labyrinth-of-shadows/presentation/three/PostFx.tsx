import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode, type ChromaticAberrationEffect, type VignetteEffect } from 'postprocessing';
import { BLOOM_CONFIG, VIGNETTE_CONFIG, bloomIntensity } from './lighting-config';
import type { SceneFx } from './scene-fx';

export interface PostFxProps {
  reducedMotion: boolean;
  /** 粒状感と色ずれを使うか */
  fine: boolean;
  fxRef?: React.RefObject<SceneFx>;
}

/**
 * 仕上げの効果。明るい部分をにじませ、明暗の幅を画面に収め、縁を落とす。
 * 影が近いほど縁が狭まり、色がずれる
 */
export function PostFx({ reducedMotion, fine, fxRef }: PostFxProps) {
  const vignetteRef = useRef<VignetteEffect>(null);
  const aberrationRef = useRef<ChromaticAberrationEffect>(null);
  const noShift = useMemo(() => new THREE.Vector2(0, 0), []);

  useFrame(({ clock }) => {
    const fx = fxRef?.current;
    if (!fx) return;
    const stress = Math.min(1, fx.danger * 0.7 + fx.hurt);
    if (vignetteRef.current) vignetteRef.current.darkness = VIGNETTE_CONFIG.darkness + stress * 0.3 + fx.hide * 0.22;
    if (aberrationRef.current) {
      const shift = reducedMotion ? 0 : (fx.danger ** 2 * 0.0016 + fx.hurt * 0.009) * (0.8 + 0.2 * Math.sin(clock.elapsedTime * 21));
      aberrationRef.current.offset.set(shift, shift * 0.4);
    }
  });

  return (
    <EffectComposer multisampling={fine ? 4 : 0}>
      <Bloom
        intensity={bloomIntensity(reducedMotion)}
        luminanceThreshold={BLOOM_CONFIG.luminanceThreshold}
        luminanceSmoothing={BLOOM_CONFIG.luminanceSmoothing}
        mipmapBlur={BLOOM_CONFIG.mipmapBlur}
      />
      {fine ? <ChromaticAberration ref={aberrationRef} offset={noShift} radialModulation modulationOffset={0.25} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette ref={vignetteRef} offset={VIGNETTE_CONFIG.offset} darkness={VIGNETTE_CONFIG.darkness} />
      {fine ? <Noise premultiply blendFunction={BlendFunction.ADD} opacity={0.18} /> : <></>}
    </EffectComposer>
  );
}
