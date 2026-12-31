/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { createLanternFrame, createLanternGlass, createSleeve } from './models';
import { getStoneMaps } from './textures/stone-maps';
import type { SceneFx } from './scene-fx';
import { approach } from './scene-fx';

/** 壁に寄っても、手元の灯りが壁に埋まって見えないよう、奥行きを手前の狭い範囲に押し込む */
const drawInFront = (material: THREE.Material): void => {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n gl_Position.z = gl_Position.z * 0.04 - gl_Position.w * 0.96;'
    );
  };
};

const ARM_LENGTH = 0.6;
const UP = new THREE.Vector3(0, 1, 0);
const ARM_DIRECTION = new THREE.Vector3();

/** 手に提げたランタン。歩くと遅れて揺れ、隠れると下げる */
export function Lantern({ fxRef, getStep }: { fxRef: React.RefObject<SceneFx>; getStep: () => { walked: number; turn: number } }) {
  const { camera, size } = useThree();
  const rigRef = useRef<THREE.Group>(null);
  const swingRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Mesh>(null);
  const sway = useRef({ x: 0, z: 0 });
  const parts = useMemo(() => {
    const iron = new THREE.MeshStandardMaterial({ color: '#6a5a48', metalness: 0.8, roughness: 0.42, fog: false });
    const glass = new THREE.MeshBasicMaterial({ color: '#ff9c45', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const wick = new THREE.MeshBasicMaterial({ color: '#ffb057', fog: false });
    // 革と布の細かな凹凸は、石の肌の模様を弱めて借りる
    const { normalMap } = getStoneMaps('block');
    const glove = new THREE.MeshStandardMaterial({ color: '#1d1511', roughness: 0.7, normalMap, normalScale: new THREE.Vector2(0.5, 0.5), fog: false });
    const cloth = new THREE.MeshStandardMaterial({ color: '#232329', roughness: 1, normalMap, normalScale: new THREE.Vector2(0.9, 0.9), fog: false });
    [iron, glass, wick, glove, cloth].forEach(drawInFront);
    return { iron, glass, wick, glove, cloth, sleeve: createSleeve(ARM_LENGTH), frame: createLanternFrame(), pane: createLanternGlass() };
  }, []);
  useEffect(() => () => Object.values(parts).forEach(p => p.dispose()), [parts]);

  useFrame(({ clock }, delta) => {
    const [rig, swing, fx] = [rigRef.current, swingRef.current, fxRef.current];
    if (!rig || !swing || !fx) return;
    const dt = Math.min(delta, 0.1) * 1000;
    const { walked, turn } = getStep();
    rig.position.copy(camera.position);
    rig.quaternion.copy(camera.quaternion);
    // 縦長の画面では、横にはみ出さないよう内側へ寄せる
    const reach = Math.min(0.46, 0.3 * (size.width / size.height));
    swing.position.set(reach, -0.2 - fx.hide * 0.3 + Math.abs(Math.sin(walked * 3.4)) * 0.012, -0.62);
    // 腕は、手から画面の右下の手前へ伸びる
    if (armRef.current) {
      ARM_DIRECTION.set(0.5, -0.62, 0.42).normalize();
      armRef.current.position.copy(swing.position).addScaledVector(ARM_DIRECTION, ARM_LENGTH / 2 + 0.03);
      armRef.current.position.y += 0.03;
      armRef.current.quaternion.setFromUnitVectors(UP, ARM_DIRECTION);
    }
    sway.current.x = approach(sway.current.x, Math.sin(walked * 3.4) * 0.1, 7, dt);
    sway.current.z = approach(sway.current.z, Math.max(-0.45, Math.min(0.45, turn * 6)), 5, dt);
    swing.rotation.set(sway.current.x, 0.4, sway.current.z + Math.sin(clock.elapsedTime * 1.4) * 0.02);
    const flicker = 0.85 + 0.15 * Math.sin(clock.elapsedTime * 13) * Math.sin(clock.elapsedTime * 7.7);
    parts.wick.color.set('#ffae52').multiplyScalar(3.2 * fx.lantern * flicker);
    parts.glass.color.set('#ff8b30').multiplyScalar(0.7 * fx.lantern * flicker);
  });

  return (
    <group ref={rigRef}>
      <mesh ref={armRef} geometry={parts.sleeve} material={parts.cloth} renderOrder={5} />
      <group ref={swingRef}>
        {/* 揺れの中心が取っ手になるよう、本体を下へずらす */}
        <group position={[0, -0.3, 0]} scale={0.84}>
          <mesh geometry={parts.frame} material={parts.iron} renderOrder={5} />
          <mesh position={[0, 0.115, 0]} scale={[0.6, 1.5, 0.6]} material={parts.wick} renderOrder={5}><sphereGeometry args={[0.03, 12, 10]} /></mesh>
          <mesh geometry={parts.pane} material={parts.glass} renderOrder={6} />
        </group>
        {/* 取っ手を握る手 */}
        <group position={[0.012, 0.03, 0.02]} rotation={[0.25, -0.3, 0.1]}>
          {[-1.5, -0.5, 0.5, 1.5].map(i => (
            <mesh key={i} position={[i * 0.021, Math.abs(i) * -0.004, -0.016]} rotation={[0.5, 0, 0]} material={parts.glove} renderOrder={5}>
              <capsuleGeometry args={[0.0115, 0.034, 4, 8]} />
            </mesh>
          ))}
          <mesh position={[0.004, 0.006, 0.026]} scale={[1.05, 0.8, 0.9]} material={parts.glove} renderOrder={5}><sphereGeometry args={[0.044, 14, 10]} /></mesh>
        </group>
      </group>
    </group>
  );
}
