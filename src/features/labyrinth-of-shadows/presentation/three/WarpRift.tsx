/* eslint-disable react/no-unknown-property */
/** テレポート型が跳んでくる先の歪み。床の渦と、縮みながら昇る輪で、現れる前に場所を知らせる */
import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { GameState } from '../../domain/types';
import { GAME_BALANCE } from '../../domain/constants';
import { ENEMY_LOOK } from './enemy-look';
import { glow } from './ToolModels';

const HOOPS = 5;
const HEIGHT = 1.9;
const { eye, rim } = ENEMY_LOOK.teleporter;

export function WarpRift({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const groupRef = useRef<THREE.Group>(null);
  const hoopsRef = useRef<(THREE.Mesh | null)[]>([]);
  const swirlRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    const warp = gameRef.current?.enemies.find(e => e.active && e.warp)?.warp;
    group.visible = !!warp;
    if (!warp) return;
    group.position.set(warp.x, 0, warp.y);
    // 現れる時が近いほど、速く大きくなる
    const progress = 1 - Math.max(0, warp.left) / GAME_BALANCE.enemy.WARP_WARNING;
    const time = clock.elapsedTime * (0.6 + progress);
    if (swirlRef.current) {
      swirlRef.current.rotation.z = -time * 5;
      swirlRef.current.scale.setScalar(0.35 + progress * 0.65);
    }
    hoopsRef.current.forEach((hoop, i) => {
      if (!hoop) return;
      const rise = (time * 0.7 + i / HOOPS) % 1;
      hoop.position.y = 0.05 + rise * HEIGHT;
      hoop.rotation.set(Math.PI / 2 + Math.sin(time * 4 + i) * 0.25, Math.cos(time * 3 + i) * 0.25, 0);
      hoop.scale.setScalar((0.3 + progress * 0.7) * (1 - rise * 0.75));
    });
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={swirlRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.28, 0.48, 40, 1, 0, Math.PI * 1.6]} />
        <meshBasicMaterial color={glow(eye, 2)} transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {Array.from({ length: HOOPS }, (_, i) => (
        <mesh key={i} ref={m => { hoopsRef.current[i] = m; }}>
          <torusGeometry args={[0.42, 0.014, 6, 36]} />
          <meshBasicMaterial color={glow(rim, 3)} transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}
