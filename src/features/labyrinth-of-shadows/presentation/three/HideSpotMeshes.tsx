/* eslint-disable react/no-unknown-property */
import React from 'react';
import * as THREE from 'three';
import '@react-three/fiber';
import type { GameState } from '../../domain/types';
import { GAME_BALANCE } from '../../domain/constants';
import { HIDE_SPOT_COLOR } from '../hide-spot-color';

/** 光の柱の高さ。アイテム（高さ 0.6 前後）と見分けられるよう、目線より上まで伸ばす */
const COLUMN_HEIGHT = 2.2;

/**
 * 隠れ場所。床の青い輪と、薄い光の柱で示す。
 * 点光源は足さない（ライト数が増えると全マテリアルの負荷が上がるため、塗りの色だけで見せる）
 */
export function HideSpotMeshes({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const spots = gameRef.current?.hideSpots ?? [];
  const radius = GAME_BALANCE.hiding.SPOT_RADIUS;
  return (
    <>
      {spots.map(({ x, y }) => (
        <group key={`${x},${y}`} position={[x, 0, y]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[radius * 0.6, radius * 0.8, 32]} />
            <meshBasicMaterial color={HIDE_SPOT_COLOR} />
          </mesh>
          <mesh position={[0, COLUMN_HEIGHT / 2, 0]}>
            <cylinderGeometry args={[radius * 0.7, radius * 0.7, COLUMN_HEIGHT, 24, 1, true]} />
            <meshBasicMaterial
              color={HIDE_SPOT_COLOR}
              transparent
              opacity={0.08}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </>
  );
}
