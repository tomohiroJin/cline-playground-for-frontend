/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DUST_SHADER, MIST_SHADER } from './shaders';
import { mulberry32 } from './textures/stone-texture';
import { useShaderMaterial } from './use-shader';

const RANGE = 7;

/** カメラのまわりに漂う塵 */
export function Dust({ count, color = '#ffcf9a', strength = 0.55 }: { count: number; color?: string; strength?: number }) {
  const { camera, size, viewport } = useThree();
  const geometry = useMemo(() => {
    const rand = mulberry32(9);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, () => rand() * RANGE), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: count }, rand), 1));
    return g;
  }, [count]);
  const material = useShaderMaterial(DUST_SHADER, () => ({
    uCenter: { value: new THREE.Vector3() },
    uPixel: { value: 1 },
    uColor: { value: new THREE.Color(color).multiplyScalar(strength) },
  }), { blending: THREE.AdditiveBlending });
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    material.uniforms.uCenter.value.copy(camera.position);
    material.uniforms.uPixel.value = (size.height / 720) * viewport.dpr;
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/** 床をはう霧 */
export function Mist({ width, depth, color = '#6f7f9c' }: { width: number; depth: number; color?: string }) {
  const material = useShaderMaterial(MIST_SHADER, () => ({ uColor: { value: new THREE.Color(color).multiplyScalar(0.12) } }));
  return (
    <>
      {[0.12, 0.34].map(y => (
        <mesh key={y} material={material} rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, y, depth / 2]} renderOrder={1}>
          <planeGeometry args={[width, depth]} />
        </mesh>
      ))}
    </>
  );
}

/** 濡れた床や金属に映り込む、上がほの青く下が暗い環境 */
export function FaintEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const source = new THREE.Scene();
    source.background = new THREE.Color('#0b0d14');
    const panels = ([['#ffb676', [4, 2, 0], 5], ['#8fb0ff', [-3, 4, 3], 3.5], ['#ff9a50', [0, 1, -5], 3]] as const)
      .map(([color, at, strength]) => {
        const panel = new THREE.Mesh(
          new THREE.SphereGeometry(0.9, 12, 8),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) })
        );
        panel.position.set(at[0], at[1], at[2]);
        source.add(panel);
        return panel;
      });
    const target = generator.fromScene(source, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.35;
    return () => {
      scene.environment = null;
      target.dispose();
      generator.dispose();
      panels.forEach(p => { p.geometry.dispose(); p.material.dispose(); });
    };
  }, [gl, scene]);
  return null;
}
