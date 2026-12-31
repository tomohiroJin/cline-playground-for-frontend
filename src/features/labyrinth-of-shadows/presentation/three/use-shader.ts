import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MOOD } from './lighting-config';

type Uniforms = Record<string, THREE.IUniform>;

/** シェーダの材質を1つ作り、時刻を毎フレーム進める。霧の色と濃さは場面とそろえる */
export const useShaderMaterial = (
  shader: { readonly vertexShader: string; readonly fragmentShader: string },
  createUniforms: () => Uniforms,
  options: Partial<THREE.ShaderMaterialParameters> = {}
): THREE.ShaderMaterial => {
  const material = useMemo(
    () => new THREE.ShaderMaterial({
      ...shader,
      transparent: true,
      depthWrite: false,
      ...options,
      uniforms: {
        uTime: { value: 0 },
        uFogColor: { value: new THREE.Color(MOOD.fog) },
        uFogDensity: { value: MOOD.fogDensity },
        ...createUniforms(),
      },
    }),
    // 材質は部品ごとに1回だけ作る。値の変更は uniforms を直接書き換える
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shader]
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock, scene }) => {
    material.uniforms.uTime.value = clock.elapsedTime;
    if (scene.fog instanceof THREE.FogExp2) {
      material.uniforms.uFogColor.value.copy(scene.fog.color);
      material.uniforms.uFogDensity.value = scene.fog.density;
    }
  });
  return material;
};
