/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { GameState, Item } from '../../domain/types';
import { CONTENT } from '../../domain/content';
import { isInHall } from '../../domain/services/hall';
import { CEILING_HEIGHT } from './maze-geometry';
import { IronMaterial } from './Decor';
import { StoneMaterial } from './StoneMaterial';
import {
  createBottle, createChain, createChestIron, createChestWood, createHourglassFrame, createHourglassSand, createKey,
  createLiquid, createPedestal, createRubble, createScroll,
} from './models';

/** 鍵がぶら下がる高さ */
const KEY_HEIGHT = 1.5;
const PEDESTAL_TOP = 0.52;

/** 形を1回だけ作り、部品が消えるときに片付ける */
const useModel = (create: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(create, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
};

const glow = (color: string, strength: number): THREE.Color => new THREE.Color(color).multiplyScalar(strength);

/** 天井から鎖で吊られ、ゆっくり回る金の鍵。落とした鍵には鎖が無い */
function KeyModel({ item, ceiling }: { item: Item; ceiling: number }) {
  const key = useModel(createKey);
  const chain = useModel(() => createChain(16));
  const spinRef = useRef<THREE.Group>(null);
  const chainRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (spinRef.current) spinRef.current.rotation.y = clock.elapsedTime * 0.8;
    if (chainRef.current) chainRef.current.visible = !item.dropped;
  });
  return (
    <group position={[0, KEY_HEIGHT, 0]}>
      <mesh ref={chainRef} geometry={chain} position={[0, ceiling - KEY_HEIGHT, 0]} scale={[1, ceiling - KEY_HEIGHT, 1]}><IronMaterial /></mesh>
      <group ref={spinRef}>
        <mesh geometry={key} castShadow>
          <meshStandardMaterial color="#ffc34d" metalness={0.95} roughness={0.28} emissive="#ff9a1f" emissiveIntensity={0.55} />
        </mesh>
      </group>
    </group>
  );
}

function BottleModel() {
  const [bottle, liquid] = [useModel(createBottle), useModel(createLiquid)];
  return (
    <>
      <mesh geometry={liquid}><meshBasicMaterial color={glow('#2fe070', 1.5)} /></mesh>
      <mesh geometry={bottle}>
        <meshStandardMaterial color="#c8ffe0" transparent opacity={0.28} roughness={0.05} metalness={0.1} envMapIntensity={2} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.034, 0.028, 0.07, 10]} /><meshStandardMaterial color="#6b4a2c" roughness={0.9} /></mesh>
    </>
  );
}

function HourglassModel() {
  const [frame, sand] = [useModel(createHourglassFrame), useModel(createHourglassSand)];
  return (
    <>
      <mesh geometry={frame} castShadow><meshStandardMaterial color="#b98a3c" metalness={0.9} roughness={0.35} /></mesh>
      <mesh geometry={sand}><meshBasicMaterial color={glow('#ff9d1c', 1.5)} /></mesh>
    </>
  );
}

function ScrollModel() {
  const scroll = useModel(createScroll);
  return <mesh geometry={scroll} castShadow><meshStandardMaterial color="#e6d3a3" emissive="#6fa8ff" emissiveIntensity={0.12} roughness={0.85} /></mesh>;
}

/** 開きかけの蓋から、橙の光が漏れる箱 */
function ChestModel() {
  const [wood, iron] = [useModel(createChestWood), useModel(createChestIron)];
  return (
    <>
      <mesh geometry={wood} castShadow><meshStandardMaterial color="#5b3a20" roughness={0.85} /></mesh>
      <mesh geometry={iron}><IronMaterial color="#4a423c" /></mesh>
      <mesh position={[0, 0.252, 0.03]}><boxGeometry args={[0.43, 0.022, 0.27]} /><meshBasicMaterial color={glow('#ff6a1c', 2.6)} /></mesh>
    </>
  );
}

function StonesModel() {
  const stones = useModel(() => createRubble(11));
  return <mesh geometry={stones} scale={1.5} castShadow><meshStandardMaterial color="#b9b2a4" emissive="#8a8272" emissiveIntensity={0.25} roughness={0.9} /></mesh>;
}

const MODELS: Partial<Record<Item['type'], () => React.ReactElement>> = {
  heal: BottleModel, speed: HourglassModel, map: ScrollModel, trap: ChestModel, stone: StonesModel,
};
/** 石の台に載せる物。罠と小石は床に置く */
const ON_PEDESTAL: ReadonlySet<Item['type']> = new Set(['heal', 'speed', 'map']);

function SingleItem({ item, ceiling }: { item: Item; ceiling: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const modelRef = useRef<THREE.Group>(null);
  const pedestal = useModel(createPedestal);
  const Model = MODELS[item.type];
  const onPedestal = ON_PEDESTAL.has(item.type);

  useFrame(({ clock }) => {
    // item.x/y は、落とした鍵が別のセルへ移ると書き換わる live な値
    groupRef.current?.position.set(item.x + 0.5, 0, item.y + 0.5);
    const model = modelRef.current;
    if (!model) return;
    model.visible = !item.got;
    if (onPedestal) model.rotation.y = clock.elapsedTime * 0.5;
  });

  return (
    <group ref={groupRef}>
      {onPedestal && <mesh geometry={pedestal} castShadow receiveShadow><StoneMaterial color="#b8b2aa" /></mesh>}
      <group ref={modelRef} position={[0, onPedestal ? PEDESTAL_TOP : 0, 0]}>
        {item.type === 'key' ? <KeyModel item={item} ceiling={ceiling} /> : Model && <Model />}
        {item.type !== 'stone' && (
          <mesh position={[0, item.type === 'key' ? 0.01 : -(onPedestal ? PEDESTAL_TOP : 0) + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.27, 0.3, 40]} />
            <meshBasicMaterial color={CONTENT.items[item.type].color} transparent opacity={0.35} depthWrite={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/** 全アイテムを描画する。アイテム配列は対局中に長さが変わらない */
export function ItemMeshes({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const g = gameRef.current;
  if (!g) return null;
  const ceilingOver = ({ x, y }: Item) => (g.hall && isInHall(g.hall, x, y) ? CEILING_HEIGHT.hall : CEILING_HEIGHT.corridor);
  return <>{g.items.map((item, i) => <SingleItem key={i} item={item} ceiling={ceilingOver(item)} />)}</>;
}
