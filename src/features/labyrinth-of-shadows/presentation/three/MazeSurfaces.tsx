/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Hall } from '../../domain/types';
import {
  buildCeilingGeometry, buildFloorGeometry, buildWallGeometry, type SurfaceGeometry,
} from './maze-geometry';
import { getStoneMaps } from './textures/stone-maps';
import type { StoneKind } from './textures/stone-texture';

const toBufferGeometry = (s: SurfaceGeometry): THREE.BufferGeometry => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(s.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(s.normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(s.uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(s.colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(s.indices, 1));
  return geometry;
};

function Surface({ geometry, kind }: { geometry: THREE.BufferGeometry; kind: StoneKind }) {
  const maps = getStoneMaps(kind);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow={kind === 'wall'} receiveShadow>
      <meshStandardMaterial {...maps} vertexColors roughness={1} metalness={0} envMapIntensity={kind === 'floor' ? 0.5 : 0.15} />
    </mesh>
  );
}

/** 迷宮の壁・床・天井。種別ごとに1回の描画で済ませる */
export function MazeSurfaces({ maze, hall }: { maze: number[][]; hall?: Hall }) {
  const [wall, floor, ceiling] = useMemo(
    () => [buildWallGeometry(maze, hall), buildFloorGeometry(maze), buildCeilingGeometry(maze, hall)].map(toBufferGeometry),
    [maze, hall]
  );
  return (
    <>
      <Surface geometry={wall} kind="wall" />
      <Surface geometry={floor} kind="floor" />
      <Surface geometry={ceiling} kind="ceiling" />
    </>
  );
}
