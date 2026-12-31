/* eslint-disable react/no-unknown-property */
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { GameState, NoteSpot } from '../../domain/types';
import { wallSides } from '../../domain/services/wall-side';

const INK_ROWS = [0.13, 0.085, 0.04, -0.005, -0.05, -0.095];

/** 壁に釘で留めた、手記の紙 */
function Note({ note, maze }: { note: NoteSpot; maze: number[][] }) {
  const ref = useRef<THREE.Group>(null);
  const side = useMemo(() => wallSides(maze, note)[0] ?? { dx: 0, dy: -1 }, [maze, note]);
  useFrame(() => { if (ref.current) ref.current.visible = !note.got; });
  return (
    <group
      ref={ref}
      position={[note.x + 0.5 + side.dx * 0.485, 1.45, note.y + 0.5 + side.dy * 0.485]}
      rotation={[0, Math.atan2(-side.dx, -side.dy), 0.06]}
    >
      <mesh>
        <planeGeometry args={[0.3, 0.4]} />
        <meshStandardMaterial color="#e2cf9f" emissive="#c79a52" emissiveIntensity={0.35} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {INK_ROWS.map((y, i) => (
        <mesh key={y} position={[-0.012 * (i % 3), y, 0.004]}>
          <planeGeometry args={[0.21 - (i % 3) * 0.03, 0.011]} />
          <meshBasicMaterial color="#2c1c10" />
        </mesh>
      ))}
      <mesh position={[0, 0.175, 0.01]}><sphereGeometry args={[0.013, 8, 6]} /><meshStandardMaterial color="#555" metalness={0.8} roughness={0.4} /></mesh>
    </group>
  );
}

export function NoteMeshes({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const g = gameRef.current;
  return <>{g?.notes.map(n => <Note key={n.id} note={n} maze={g.maze} />)}</>;
}
