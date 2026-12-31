/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { EnemyType } from '../../domain/types';
import { createBillboardGeometry } from './Billboards';
import { ENEMY_LOOK } from './enemy-look';
import { createArm, createCloak, createLanternFrame } from './models';
import { approach } from './scene-fx';
import { CLOAK_SHADER, SMOKE_SHADER } from './shaders';
import { useShaderMaterial } from './use-shader';

const SMOKE_COUNT = 14;
const EYE_HEIGHT_ON_BODY = 1.775;

/** 体から立ちのぼる黒い煙 */
function Smoke({ opacity }: { opacity: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => createBillboardGeometry(Array.from({ length: SMOKE_COUNT }, () => '#050406')), []);
  const material = useShaderMaterial(SMOKE_SHADER, () => ({ uOpacity: { value: opacity } }));
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const life = (clock.elapsedTime * 0.28 + i / SMOKE_COUNT) % 1;
      const angle = i * 2.4 + clock.elapsedTime * 0.3;
      const spread = 0.18 + life * 0.3;
      const size = Math.sin(life * Math.PI) * (0.55 + (i % 3) * 0.16);
      matrix.makeScale(size, size, size).setPosition(Math.cos(angle) * spread, life * 2.1, Math.sin(angle) * spread - life * 0.25);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geometry, material, SMOKE_COUNT]} frustumCulled={false} renderOrder={2} />;
}

export interface ShadowFigureProps {
  type: EnemyType;
  /** 追っている度合いを毎フレーム答える。腕を伸ばし、前へ倒れる */
  getRage?: () => number;
}

/** 影の者。布をまとった人影で、細い目だけが光る。原点が足元で、+Z が正面 */
export function ShadowFigure({ type, getRage }: ShadowFigureProps) {
  const look = ENEMY_LOOK[type];
  const shapes = useMemo(() => ({ cloak: createCloak(), arm: createArm(), lantern: createLanternFrame() }), []);
  const cloak = useShaderMaterial(CLOAK_SHADER, () => ({
    uLunge: { value: 0 },
    uRim: { value: new THREE.Color(look.rim) },
    uOpacity: { value: look.opacity },
    uLit: { value: type === 'wanderer' ? 0.4 : 1 },
  }), { side: THREE.DoubleSide, depthWrite: true });
  const eye = useMemo(() => new THREE.Color(look.eye).multiplyScalar(6), [look]);
  const armRefs = useRef<(THREE.Group | null)[]>([]);
  const eyesRef = useRef<THREE.Group>(null);
  const rage = useRef(0);

  useEffect(() => () => Object.values(shapes).forEach(s => s.dispose()), [shapes]);
  useFrame(({ clock }, delta) => {
    rage.current = approach(rage.current, getRage?.() ?? 0, 4, Math.min(delta, 0.1) * 1000);
    const r = rage.current;
    const t = clock.elapsedTime;
    cloak.uniforms.uLunge.value = r;
    armRefs.current.forEach((arm, i) => {
      if (!arm) return;
      const side = i === 0 ? -1 : 1;
      arm.position.set(side * 0.21, 1.34 - r * 0.02, r * 0.17);
      // 普段は垂らし、追うと前へ伸ばす
      arm.rotation.set(1.25 - r * 1.2 + Math.sin(t * 2.1 + i * 2) * 0.07, side * (0.12 - r * 0.2), 0);
    });
    if (eyesRef.current) {
      eyesRef.current.position.z = 0.115 + r * 0.3;
      // 目を細めたり見開いたりする
      eyesRef.current.scale.y = 0.75 + r * 0.7 + Math.sin(t * 0.9) * 0.12;
    }
  });

  return (
    <group scale={[look.scale[0], look.scale[1], look.scale[0]]}>
      <mesh geometry={shapes.cloak} material={cloak} castShadow />
      {[0, 1].map(i => (
        <group key={i} ref={g => { armRefs.current[i] = g; }}>
          <mesh geometry={shapes.arm} castShadow>
            {/* 光を返さない、影そのものの腕 */}
            <meshBasicMaterial color="#040203" transparent={look.opacity < 0.9} opacity={look.opacity} />
          </mesh>
          {/* 片手に、火の消えた灯りを提げている（手記の五枚目） */}
          {i === 0 && type === 'chaser' && (
            <mesh geometry={shapes.lantern} position={[0, -0.12, 0.9]} rotation={[-1.25, 0, 0]} scale={0.95}>
              <meshStandardMaterial color="#2b2522" metalness={0.8} roughness={0.5} />
            </mesh>
          )}
        </group>
      ))}
      <group ref={eyesRef} position={[0, EYE_HEIGHT_ON_BODY, 0.115]}>
        {[-1, 1].map(s => (
          <mesh key={s} position={[s * 0.05, 0, 0]} rotation={[0, 0, s * 0.22]} scale={[1.7, 0.5, 0.4]}>
            <sphereGeometry args={[0.017, 12, 8]} />
            <meshBasicMaterial color={eye} toneMapped={false} fog={false} />
          </mesh>
        ))}
      </group>
      <Smoke opacity={look.opacity} />
    </group>
  );
}
