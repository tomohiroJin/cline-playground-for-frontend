/* eslint-disable react/no-unknown-property */
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { EnemyType } from '../../domain/types';
import { graspPose } from './grasp-pose';
import type { SceneFx } from './scene-fx';
import { ShadowFigure } from './ShadowFigure';

/** 壁より手前に描くための、描く順番 */
const FRONT = 10;

const clearDepth = (gl: THREE.WebGLRenderer): void => gl.clearDepth();

/** 捕まった瞬間に、目の前へ迫る影。壁に寄っていても隠れないよう、ほかの物の後に描く */
export function Grasp({ type, fxRef }: { type: EnemyType; fxRef: React.RefObject<SceneFx> }) {
  const groupRef = useRef<THREE.Group>(null);
  const isWarm = useRef(false);

  useEffect(() => {
    groupRef.current?.traverse(o => {
      if (!(o instanceof THREE.Mesh) || o.name === 'depth') return;
      o.renderOrder = FRONT + 1;
      o.frustumCulled = false;
      // 不透明な物は先にまとめて描かれるので、半透明の側に入れて順番をそろえる
      (o.material as THREE.Material).transparent = true;
    });
  }, []);

  useFrame(({ camera }) => {
    const g = groupRef.current;
    if (!g) return;
    const pose = fxRef.current.hurtBy === type ? graspPose(fxRef.current.hurt) : null;
    // 材質の準備で止まらないよう、最初の1回は見えない大きさで描いておく
    g.visible = pose !== null || !isWarm.current;
    isWarm.current = true;
    const { distance, drop, scale } = pose ?? { distance: 1, drop: 0, scale: 0.0001 };
    g.position.set(0, -drop, -distance).applyQuaternion(camera.quaternion).add(camera.position);
    g.quaternion.copy(camera.quaternion);
    g.scale.setScalar(scale);
  });

  return (
    <group ref={groupRef}>
      <mesh name="depth" renderOrder={FRONT} frustumCulled={false} onBeforeRender={clearDepth}>
        <planeGeometry args={[0.001, 0.001]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <ShadowFigure type={type} getRage={() => 1} />
    </group>
  );
}
