/* eslint-disable react/no-unknown-property */
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { DecorPlan, Placed, WallMount } from './decor-layout';
import { Flames } from './Billboards';
import {
  createBeam, createBones, createChain, createPilaster, createQuoin, createRubble, createSconce, createSkullSockets,
} from './models';
import { StoneMaterial } from './StoneMaterial';

/** 松明の炎の高さと、壁からの離れ */
export const TORCH_FLAME = { height: 1.98, gap: 0.25, color: '#ff8a35' } as const;

const mountMatrix = ({ x, z, nx, nz }: WallMount, y = 0): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)).setPosition(x, y, z);

const placedMatrix = ({ x, z, angle, scale }: Placed, y = 0): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z);

/** 同じ形をまとめて描く */
export function Instances({ geometry, matrices, children, castShadow = false }: {
  geometry: THREE.BufferGeometry;
  matrices: readonly THREE.Matrix4[];
  children: React.ReactNode;
  castShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (matrices.length === 0) return null;
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} castShadow={castShadow} receiveShadow>
      {children}
    </instancedMesh>
  );
}

export function IronMaterial({ color = '#3a3633' }: { color?: string }) {
  return <meshStandardMaterial color={color} metalness={0.75} roughness={0.55} />;
}

const RUBBLE_KINDS = 3;

/** 柱・梁・松明・瓦礫・骨・鎖 */
export function Decor({ plan, getTorchLevel }: { plan: DecorPlan; getTorchLevel?: (i: number) => number }) {
  const geometries = useMemo(() => ({
    pilaster: createPilaster(), quoin: createQuoin(), beam: createBeam(), sconce: createSconce(), bones: createBones(),
    sockets: createSkullSockets(), chain: createChain(),
    rubble: Array.from({ length: RUBBLE_KINDS }, (_, i) => createRubble(i * 97 + 5)),
  }), []);
  const matrices = useMemo(() => ({
    pilasters: plan.pilasters.map(m => mountMatrix(m)),
    quoins: plan.corners.map(c =>
      new THREE.Matrix4().makeRotationY(Math.atan2(-c.wx, -c.wz) - Math.PI / 4).setPosition(c.x, 0, c.z)),
    sconces: plan.torches.map(m => mountMatrix(m, 1.7)),
    beams: plan.beams.map(b =>
      new THREE.Matrix4().makeRotationY(b.along === 'x' ? 0 : Math.PI / 2).setPosition(b.x, 0, b.z)),
    rubble: Array.from({ length: RUBBLE_KINDS }, (_, kind) =>
      plan.rubble.filter((_r, i) => i % RUBBLE_KINDS === kind).map(r => placedMatrix(r))),
    bones: plan.bones.map(b => placedMatrix(b)),
    chains: plan.chains.map(c => placedMatrix(c, 2.8)),
  }), [plan]);
  const flames = useMemo(() => plan.torches.map(t => ({
    position: [t.x + t.nx * TORCH_FLAME.gap, TORCH_FLAME.height + 0.1, t.z + t.nz * TORCH_FLAME.gap] as const,
    size: 0.62, color: TORCH_FLAME.color,
  })), [plan]);

  return (
    <>
      <Instances geometry={geometries.pilaster} matrices={matrices.pilasters} castShadow><StoneMaterial color="#b8b2aa" /></Instances>
      <Instances geometry={geometries.quoin} matrices={matrices.quoins}><StoneMaterial color="#aeaaa4" /></Instances>
      <Instances geometry={geometries.beam} matrices={matrices.beams}><StoneMaterial color="#8f8a84" /></Instances>
      <Instances geometry={geometries.sconce} matrices={matrices.sconces}><IronMaterial /></Instances>
      {geometries.rubble.map((geometry, i) => (
        <Instances key={i} geometry={geometry} matrices={matrices.rubble[i]} castShadow>
          <meshStandardMaterial color="#5c5852" roughness={0.95} />
        </Instances>
      ))}
      <Instances geometry={geometries.bones} matrices={matrices.bones} castShadow>
        <meshStandardMaterial color="#b9ab8c" roughness={0.8} />
      </Instances>
      <Instances geometry={geometries.sockets} matrices={matrices.bones}><meshBasicMaterial color="#080605" /></Instances>
      <Instances geometry={geometries.chain} matrices={matrices.chains}><IronMaterial /></Instances>
      <Flames flames={flames} getLevel={getTorchLevel} />
    </>
  );
}
