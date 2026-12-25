/**
 * 亥の刻（美福門の前）の盤面。
 * 手数・開始位置は仮の値（.docs/hyakki-20261225-01/decisions.md の「仮に置いている」）。
 * 変えるときはこのファイルだけを直す。道筋と出発の時差は generate.ts がシードから決める。
 */
import { isInsideBoard } from './position';
import type { Position } from './position';
import type { YokaiId } from './yokai';

/** 築地塀（wall）と門（gate）には入れない */
export type Terrain = 'ground' | 'wall' | 'gate';

/** 行列の1体。出発の時差（delay 手）のあと、道筋の先頭から1手に1マスずつ進む */
export type ProcessionMember = {
  readonly yokai: YokaiId;
  readonly delay: number;
};

export type HourBoard = {
  readonly turnLimit: number;
  readonly playerStart: Position;
  readonly terrainAt: (position: Position) => Terrain;
  /** 行列の全員が通る道筋。隣り合うマスは上下左右に1マスだけ離れている */
  readonly path: ReadonlyArray<Position>;
  /** 行列の顔ぶれ。同じ妖怪は1体まで */
  readonly members: ReadonlyArray<ProcessionMember>;
};

const GATE_X = 3;

// 上の1列が築地塀で、中央が門
const boarHourTerrainAt = (position: Position): Terrain =>
  position.y !== 0 ? 'ground' : position.x === GATE_X ? 'gate' : 'wall';

/** 亥の刻の数値（仮）。手数、開始位置、行列の顔ぶれ（名簿の順） */
export const BOAR_HOUR_TURN_LIMIT = 12;
export const BOAR_HOUR_PLAYER_START: Position = { x: 3, y: 3 };
export const BOAR_HOUR_ROSTER: ReadonlyArray<YokaiId> = ['oni', 'kasa', 'me', 'kitsune'];

/** 道筋と出発の時差（名簿の順）から、亥の刻の盤面を作る */
export const createBoarHour = (path: ReadonlyArray<Position>, delays: ReadonlyArray<number>): HourBoard => ({
  turnLimit: BOAR_HOUR_TURN_LIMIT,
  playerStart: BOAR_HOUR_PLAYER_START,
  terrainAt: boarHourTerrainAt,
  path,
  members: BOAR_HOUR_ROSTER.map((yokai, index) => ({ yokai, delay: delays[index] ?? 0 })),
});

export const isWalkable = (board: HourBoard, position: Position): boolean =>
  isInsideBoard(position) && board.terrainAt(position) === 'ground';
