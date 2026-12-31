/* eslint-disable react/no-unknown-property */
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Entity, GameState } from '../../domain/types';
import { findRouteToExit } from '../../domain/services/key-call';
import { planWisps, WISP_COUNT } from './guide-wisps';

/** 道を引き直す間隔（ms） */
const REROUTE_INTERVAL = 400;
const RADIUS = 0.046;

/** 最後の鍵の後、扉への道を漂う灯。手元のランタンと同じ色で、点光源は使わない */
export function GuideWisps({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const routeRef = useRef<{ cells: readonly Entity[]; at: number }>({ cells: [], at: -Infinity });
  const color = useMemo(() => new THREE.Color('#ffb765').multiplyScalar(2.6), []);
  const matrix = useMemo(() => new THREE.Matrix4(), []);

  useFrame(() => {
    const g = gameRef.current;
    const mesh = meshRef.current;
    if (!g || !mesh) return;
    if (g.escaping && g.gTime - routeRef.current.at > REROUTE_INTERVAL) {
      routeRef.current = { cells: findRouteToExit(g), at: g.gTime };
    }
    const wisps = g.escaping ? planWisps(routeRef.current.cells, g.gTime) : [];
    for (let i = 0; i < WISP_COUNT; i++) {
      const w = wisps[i];
      const size = w?.size ?? 0;
      matrix.makeScale(size, size, size).setPosition(w?.x ?? 0, w?.height ?? -1, w?.y ?? 0);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, WISP_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[RADIUS, 8, 6]} />
      <meshBasicMaterial color={color} fog={false} />
    </instancedMesh>
  );
}
