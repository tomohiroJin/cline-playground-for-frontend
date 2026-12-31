/* eslint-disable react/no-unknown-property */
import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { chooseLights, type LightSource } from './light-pool';
import { approach } from './scene-fx';

const POOL_SIZE = 5;
const SLOTS = Array.from({ length: POOL_SIZE }, (_, i) => i);
/** 割り当てを見直す間隔（フレーム） */
const REASSIGN_EVERY = 10;

/**
 * 決まった数の点光源を、近くの光る物へ割り当てる。
 * 割り当てが変わるときは、いったん消してから移し、灯りが飛んで見えないようにする
 */
export function LightPool({ getSources }: { getSources: () => readonly LightSource[] }) {
  const { camera } = useThree();
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const assigned = useRef<(string | null)[]>(SLOTS.map(() => null));
  const shown = useRef<(string | null)[]>(SLOTS.map(() => null));
  const frame = useRef(0);

  useFrame(({ clock }, delta) => {
    const sources = getSources();
    if (frame.current++ % REASSIGN_EVERY === 0) {
      assigned.current = chooseLights(sources, camera.position, assigned.current);
    }
    SLOTS.forEach(i => {
      const light = lights.current[i];
      if (!light) return;
      if (shown.current[i] !== assigned.current[i] && light.intensity < 0.05) shown.current[i] = assigned.current[i];
      const source = sources.find(s => s.id === shown.current[i]);
      const stays = source !== undefined && shown.current[i] === assigned.current[i];
      const flicker = 0.88 + 0.12 * Math.sin(clock.elapsedTime * 9 + i * 2.4) * Math.sin(clock.elapsedTime * 5.3 + i);
      light.intensity = approach(light.intensity, stays ? source.intensity * flicker : 0, 9, Math.min(delta, 0.1) * 1000);
      if (!source) return;
      light.position.set(source.x, source.y, source.z);
      light.color.set(source.color);
      light.distance = source.distance;
    });
  });

  return <>{SLOTS.map(i => <pointLight key={i} ref={l => { lights.current[i] = l; }} intensity={0} decay={1.8} />)}</>;
}
