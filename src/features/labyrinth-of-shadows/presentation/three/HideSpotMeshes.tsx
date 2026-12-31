/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Entity, GameState } from '../../domain/types';
import { distance } from '../../../../shared/utils/math-utils';
import { HIDE_SPOT_COLOR } from '../hide-spot-color';
import { findSuspectedSpot } from '../../domain/services/key-call';
import { SUSPECTED_COLOR, suspectedPulse } from './light-sources';
import { planHideView } from './camera-rig';
import { Flames } from './Billboards';
import { IronMaterial } from './Decor';
import { createBar, createLanternFrame } from './models';
import { approach } from './scene-fx';

const BAR_COUNT = 11;
/** 格子の弧の半径（セル）と広がり */
const CAGE_RADIUS = 0.62;
const CAGE_SPREAD = Math.PI * 1.02;
/** 出入り口になる、真ん中の本数 */
const GATE_BARS = 5;
/** 開いているときに、格子が床へ沈む深さ */
const SUNK = -2.05;

const isGateBar = (i: number): boolean => Math.abs(i - (BAR_COUNT - 1) / 2) <= (GATE_BARS - 1) / 2;

/** 隅を囲む鉄格子。入ると、出入り口の格子がせり上がって閉じる */
function HideSpot({ spot, gameRef }: { spot: Entity; gameRef: React.MutableRefObject<GameState | null> }) {
  const { x, y } = spot;
  const view = useMemo(() => planHideView(gameRef.current?.maze ?? [], { x, y }), [gameRef, x, y]);
  const [bar, lantern] = useMemo(() => [createBar(), createLanternFrame()], []);
  const gateRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.MeshBasicMaterial>(null);
  useEffect(() => () => { bar.dispose(); lantern.dispose(); }, [bar, lantern]);

  useFrame((_, delta) => {
    const g = gameRef.current;
    if (!g || !gateRef.current) return;
    const isSuspected = findSuspectedSpot(g) === spot;
    ringRef.current?.color.set(isSuspected ? SUSPECTED_COLOR : HIDE_SPOT_COLOR)
      .multiplyScalar(isSuspected ? 1.8 * suspectedPulse(g.gTime) : 1.4);
    const isInside = g.hiding && distance(g.player.x, g.player.y, x, y) < 0.7;
    gateRef.current.position.y = approach(gateRef.current.position.y, isInside ? 0 : SUNK, 9, Math.min(delta, 0.1) * 1000);
  });

  const bars = Array.from({ length: BAR_COUNT }, (_, i) => {
    const a = view.angle + (i / (BAR_COUNT - 1) - 0.5) * CAGE_SPREAD;
    return { i, at: [Math.cos(a) * CAGE_RADIUS, 0, Math.sin(a) * CAGE_RADIUS] as const };
  });
  const back = { x: -Math.cos(view.angle) * 0.42, z: -Math.sin(view.angle) * 0.42 };
  const drawBars = (gate: boolean) => bars.filter(b => isGateBar(b.i) === gate).map(b => (
    <mesh key={b.i} geometry={bar} position={b.at}><IronMaterial color="#2c2f36" /></mesh>
  ));

  return (
    <group position={[x, 0, y]}>
      {drawBars(false)}
      <group ref={gateRef} position={[0, SUNK, 0]}>{drawBars(true)}</group>
      {/* 上下の輪。背の側は壁に埋まる */}
      {[0.03, 2.12].map(h => (
        <mesh key={h} position={[0, h, 0]} rotation={[Math.PI / 2, 0, view.angle - CAGE_SPREAD / 2]}>
          <torusGeometry args={[CAGE_RADIUS, 0.022, 6, 40, CAGE_SPREAD]} />
          <IronMaterial color="#2c2f36" />
        </mesh>
      ))}
      {/* 目印の青い灯。隅の上から提げる */}
      <group position={[back.x, 1.92, back.z]}>
        <mesh geometry={lantern} scale={0.9}><IronMaterial /></mesh>
        <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.008, 0.008, 0.8, 5]} /><IronMaterial /></mesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.4, 0.44, 48]} />
        <meshBasicMaterial ref={ringRef} transparent opacity={0.8} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function HideSpotMeshes({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const g = gameRef.current;
  const flames = useMemo(() => (g?.hideSpots ?? []).map(s => {
    const { angle } = planHideView(g?.maze ?? [], s);
    return { position: [s.x - Math.cos(angle) * 0.42, 2.07, s.y - Math.sin(angle) * 0.42] as const, size: 0.4, color: '#3d86ff' };
  }), [g]);
  return (
    <>
      {g?.hideSpots.map(s => <HideSpot key={`${s.x},${s.y}`} spot={s} gameRef={gameRef} />)}
      <Flames flames={flames} />
    </>
  );
}
