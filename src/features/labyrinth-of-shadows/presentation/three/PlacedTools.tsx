/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { GameState, PlacedTool } from '../../domain/types';
import { GAME_BALANCE } from '../../domain/constants';
import { HIDE_SPOT_COLOR } from '../hide-spot-color';
import { BellModel, CandleModel, glow, WardModel } from './ToolModels';

const TYPES = ['candle', 'ward', 'bell'] as const;
/** 同じ種類を同時に置ける数の目安。超えた分は描かない */
const SLOTS = 2;
const RING = {
  candle: { color: HIDE_SPOT_COLOR, radius: GAME_BALANCE.tool.CANDLE_RADIUS },
  ward: { color: '#ff5a3c', radius: GAME_BALANCE.tool.WARD_RADIUS },
  bell: { color: '#e8c06a', radius: 0.34 },
} as const;
const MODELS = { candle: CandleModel, ward: WardModel, bell: BellModel } as const;

/** 床に置いた道具1つ分。形は始めから用意しておき、置かれたら見せる */
function Slot({ type, index, gameRef }: { type: PlacedTool['type']; index: number; gameRef: React.MutableRefObject<GameState | null> }) {
  const groupRef = useRef<THREE.Group>(null);
  const modelRef = useRef<THREE.Group>(null);
  const { color, radius } = RING[type];
  const ring = useMemo(() => new THREE.RingGeometry(radius - 0.035, radius, 48), [radius]);
  useEffect(() => () => ring.dispose(), [ring]);
  const Model = MODELS[type];

  useFrame(({ clock }) => {
    const group = groupRef.current;
    const g = gameRef.current;
    if (!group || !g) return;
    const placed = g.placed.filter(p => p.type === type)[index];
    group.visible = !!placed;
    if (!placed || !modelRef.current) return;
    group.position.set(placed.x, 0, placed.y);
    // 鈴は、鳴った直後だけ大きく揺れる
    const sinceRing = GAME_BALANCE.tool.BELL_INTERVAL - placed.left;
    const swing = type === 'bell' && placed.ringsLeft < GAME_BALANCE.tool.BELL_RINGS ? Math.exp(-sinceRing / 500) * 0.5 : 0;
    modelRef.current.rotation.z = Math.sin(clock.elapsedTime * 26) * swing;
    // 蝋燭は、残りに合わせて短くなる
    if (type === 'candle') modelRef.current.scale.y = 0.35 + 0.65 * (placed.left / GAME_BALANCE.tool.CANDLE_DURATION);
  });

  return (
    <group ref={groupRef} visible={false}>
      <group ref={modelRef}><Model /></group>
      <mesh geometry={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
        <meshBasicMaterial color={glow(color, 1.5)} transparent opacity={0.75} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** 床に広がる輪。札が影を封じたときと、鈴が鳴ったときに出す */
const WAVES = {
  seal: { color: '#ff4a28', reach: GAME_BALANCE.tool.SEAL_RADIUS, duration: 900 },
  bell: { color: '#e8c06a', reach: 5, duration: 1100 },
} as const;

/** 輪の中心と、出てからの時間（ms） */
const findWave = (g: GameState, kind: keyof typeof WAVES): { x: number; y: number; age: number } | undefined => {
  if (kind === 'seal') return g.sealed && { ...g.sealed, age: g.gTime - g.sealed.at };
  const bell = g.placed.find(p => p.type === 'bell' && p.ringsLeft < GAME_BALANCE.tool.BELL_RINGS);
  return bell && { x: bell.x, y: bell.y, age: GAME_BALANCE.tool.BELL_INTERVAL - bell.left };
};

function Wave({ kind, gameRef }: { kind: keyof typeof WAVES; gameRef: React.MutableRefObject<GameState | null> }) {
  const meshRef = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(null);
  const { color, reach, duration } = WAVES[kind];

  useFrame(() => {
    const mesh = meshRef.current;
    const g = gameRef.current;
    if (!mesh || !g) return;
    const wave = findWave(g, kind);
    mesh.visible = !!wave && wave.age < duration;
    if (!wave || !mesh.visible) return;
    const progress = wave.age / duration;
    mesh.position.set(wave.x, 0.03, wave.y);
    mesh.scale.setScalar(Math.max(0.01, reach * (1 - (1 - progress) ** 3)));
    mesh.material.opacity = 1 - progress;
  });

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.86, 1, 56]} />
      <meshBasicMaterial color={glow(color, 2.6)} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

export function PlacedTools({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  return (
    <>
      {TYPES.flatMap(type => Array.from({ length: SLOTS }, (_, i) => <Slot key={`${type}${i}`} type={type} index={i} gameRef={gameRef} />))}
      <Wave kind="seal" gameRef={gameRef} />
      <Wave kind="bell" gameRef={gameRef} />
    </>
  );
}
