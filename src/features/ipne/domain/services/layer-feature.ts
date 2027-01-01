/**
 * 層ごとの仕掛け（塞がる道と、壁の脈）
 */
import { GAME_BALANCE } from '../config/game-balance';
import { LayerFeature } from '../types/stage';
import { TileSeal } from '../types/survey';
import { GameMap, Position, TileType } from '../types/world';

const { layer } = GAME_BALANCE;

export interface PulseState {
  /** 脈が光っていて、敵と調査が速い間か */
  isBeating: boolean;
  /** 光の強さ（0〜1）。光りだす前から、前ぶれとして少しずつ上がる */
  glow: number;
}

const CALM: PulseState = { isBeating: false, glow: 0 };
/** 前ぶれの間の、光の強さの上限 */
const WARNING_GLOW = 0.45;

/** 壁の脈のいまの状態（脈のない層では、いつも静か） */
export const getPulse = (feature: LayerFeature | undefined, now: number): PulseState => {
  if (feature !== 'pulse') return CALM;
  const phase = now % layer.pulsePeriodMs;
  const beatStart = layer.pulsePeriodMs - layer.pulseBeatMs;
  if (phase >= beatStart) return { isBeating: true, glow: 1 };
  const warning = 1 - (beatStart - phase) / layer.pulseWarningMs;
  return warning <= 0 ? CALM : { isBeating: false, glow: warning * WARNING_GLOW };
};

const replaceTiles = (map: GameMap, seal: TileSeal, pick: (tile: TileSeal['tiles'][number]) => GameMap[number][number]): GameMap => {
  const next = map.map(row => [...row]);
  for (const tile of seal.tiles) next[tile.y][tile.x] = pick(tile);
  return next;
};

/** 中心から決まった距離の床を、ひと回り塞ぐ。敵のいるマスは塞がない */
export const createSeal = (map: GameMap, center: Position, occupied: readonly Position[], now: number): TileSeal => {
  const tiles = map.flatMap((row, y) => row.flatMap((original, x) => {
    const isOnRing = Math.max(Math.abs(x - center.x), Math.abs(y - center.y)) === layer.sealDistance;
    const isFree = original === TileType.FLOOR && !occupied.some(thing => thing.x === x && thing.y === y);
    return isOnRing && isFree ? [{ x, y, original }] : [];
  }));
  return { tiles, until: now + layer.sealDurationMs };
};

export const closeSeal = (map: GameMap, seal: TileSeal): GameMap => replaceTiles(map, seal, () => TileType.WALL);

export const openSeal = (map: GameMap, seal: TileSeal): GameMap => replaceTiles(map, seal, ({ original }) => original);
