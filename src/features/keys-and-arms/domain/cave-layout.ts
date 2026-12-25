/**
 * KEYS & ARMS — 周ごとの洞窟の配置
 *
 * 鍵を守る3つの仕掛け（檻・コウモリ・ミミック）が、3つの部屋を周ごとに入れ替わる。
 */
import { ROOM_NAMES } from './constants';

/** 仕掛けごとの部屋番号（POS の添字） */
export interface CaveRooms {
  readonly cage: number;
  readonly bat: number;
  readonly mimic: number;
}

/** 1周目の配置。背景と仕掛けの絵は、この配置の座標で描かれている */
export const HOME_ROOMS: CaveRooms = { cage: 9, bat: 4, mimic: 5 };

const LAYOUTS: readonly CaveRooms[] = [
  HOME_ROOMS,
  { cage: 5, bat: 9, mimic: 4 },
  { cage: 4, bat: 5, mimic: 9 },
];

/** その周の仕掛けの部屋 */
export function caveRooms(loop: number): CaveRooms {
  return LAYOUTS[(loop - 1) % LAYOUTS.length];
}

/** その周の部屋の名前。仕掛けの部屋は、仕掛けと一緒に名前も移る */
export function roomName(loop: number, pos: number): string {
  const rooms = caveRooms(loop);
  const gimmick = (['cage', 'bat', 'mimic'] as const).find(key => rooms[key] === pos);
  return ROOM_NAMES[gimmick ? HOME_ROOMS[gimmick] : pos];
}
