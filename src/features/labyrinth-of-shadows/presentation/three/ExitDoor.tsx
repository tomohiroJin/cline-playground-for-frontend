/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { GameState } from '../../domain/types';
import { wallSides } from '../../domain/services/wall-side';
import { IronMaterial } from './Decor';
import { StoneMaterial } from './StoneMaterial';
import { createDoorFrame, createDoorIron, createDoorWood, createPadlock } from './models';
import { approach } from './scene-fx';

const LEAVES = [-1, 1] as const;
/** 鍵がそろったときに扉が開く角度 */
const AJAR = 1.3;

export interface DoorProps {
  /** 錠前の数 */
  locks: number;
  /** 外れた錠前の数を毎フレーム答える */
  getOpened: () => number;
  /** 開く角度の上限 */
  ajar?: number;
}

/** 錠前の付いた両開きの扉。原点が壁の足元で、+Z が通路 */
export function Door({ locks, getOpened, ajar = AJAR }: DoorProps) {
  const shapes = useMemo(() => ({
    frame: createDoorFrame(),
    wood: LEAVES.map(createDoorWood),
    iron: LEAVES.map(createDoorIron),
    lock: createPadlock(),
  }), []);
  const leafRefs = useRef<(THREE.Group | null)[]>([]);
  const lockRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lightRef = useRef<THREE.MeshBasicMaterial>(null);
  const swing = useRef(0);
  useEffect(() => () => [shapes.frame, ...shapes.wood, ...shapes.iron, shapes.lock].forEach(s => s.dispose()), [shapes]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1) * 1000;
    const opened = getOpened();
    const isOpen = opened >= locks;
    swing.current = approach(swing.current, isOpen ? ajar : 0, 1.6, dt);
    leafRefs.current.forEach((leaf, i) => { if (leaf) leaf.rotation.y = LEAVES[i] * swing.current; });
    // 外れた錠前は、床へ落ちて消える
    lockRefs.current.forEach((lock, i) => {
      if (!lock) return;
      const target = i < opened ? -1.2 : 0;
      lock.position.y = approach(lock.position.y, target, 5, dt);
      lock.visible = lock.position.y > -1.1;
    });
    lightRef.current?.color.set('#a9c8ff').multiplyScalar(0.02 + (swing.current / AJAR) * 1.1);
  });

  return (
    <group>
      <mesh geometry={shapes.frame} castShadow receiveShadow><StoneMaterial color="#cbc5bc" /></mesh>
      {/* 扉の向こうの光 */}
      <mesh position={[0, 1.35, 0.012]}><planeGeometry args={[1.32, 2.72]} /><meshBasicMaterial ref={lightRef} fog={false} /></mesh>
      {LEAVES.map((side, i) => (
        <group key={side} ref={g => { leafRefs.current[i] = g; }} position={[side * 0.66, 0.05, 0.03]}>
          <mesh geometry={shapes.wood[i]} castShadow receiveShadow><meshStandardMaterial color="#33200f" roughness={0.85} /></mesh>
          <mesh geometry={shapes.iron[i]}><IronMaterial color="#58504a" /></mesh>
        </group>
      ))}
      <group position={[0, 1.55, 0.17]}>
        {Array.from({ length: locks }, (_, i) => (
          <mesh key={i} ref={m => { lockRefs.current[i] = m; }} geometry={shapes.lock} position={[0, 0, 0]} userData={{ slot: i }}>
            <meshStandardMaterial color="#c9973a" metalness={0.9} roughness={0.35} emissive="#7a4a10" emissiveIntensity={0.35} />
          </mesh>
        )).map((lock, i) => <group key={i} position={[(i % 2 ? 1 : -1) * 0.12, -Math.floor(i / 2) * 0.24, 0]}>{lock}</group>)}
      </group>
    </group>
  );
}

/** 迷宮の出口 */
export function ExitDoor({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const g = gameRef.current;
  if (!g) return null;
  const cell = { x: Math.floor(g.exit.x), y: Math.floor(g.exit.y) };
  const { dx, dy } = wallSides(g.maze, cell)[0] ?? { dx: 0, dy: -1 };
  return (
    <group position={[g.exit.x + dx * 0.5, 0, g.exit.y + dy * 0.5]} rotation={[0, Math.atan2(-dx, -dy), 0]}>
      <Door locks={g.reqKeys} getOpened={() => gameRef.current?.keys ?? 0} />
    </group>
  );
}
