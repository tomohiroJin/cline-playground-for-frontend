/**
 * 亥の刻（美福門の前）の盤面。
 * 手数・開始位置・道筋は仮の値（.docs/hyakki-20261225-01/decisions.md の「仮に置いている」）。
 * 変えるときはこのファイルだけを直す。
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

// 右端の大宮大路から入り、S字に折れて、また大宮大路へ抜ける固定の道筋
const BOAR_HOUR_PATH: ReadonlyArray<Position> = [
  { x: 6, y: 2 },
  { x: 5, y: 2 },
  { x: 4, y: 2 },
  { x: 3, y: 2 },
  { x: 2, y: 2 },
  { x: 1, y: 2 },
  { x: 1, y: 3 },
  { x: 1, y: 4 },
  { x: 2, y: 4 },
  { x: 3, y: 4 },
  { x: 4, y: 4 },
  { x: 5, y: 4 },
  { x: 6, y: 4 },
];

export const BOAR_HOUR: HourBoard = {
  turnLimit: 12,
  playerStart: { x: 3, y: 3 },
  terrainAt: boarHourTerrainAt,
  path: BOAR_HOUR_PATH,
  // 名簿の順に、2手おきに大宮大路から入る
  members: [
    { yokai: 'oni', delay: 0 },
    { yokai: 'kasa', delay: 2 },
    { yokai: 'me', delay: 4 },
    { yokai: 'kitsune', delay: 6 },
  ],
};

export const isWalkable = (board: HourBoard, position: Position): boolean =>
  isInsideBoard(position) && board.terrainAt(position) === 'ground';
