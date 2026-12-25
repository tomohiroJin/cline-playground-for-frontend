/**
 * 1つの刻の盤面（.docs/hyakki-20261225-01/design.md「盤面と構成」）。
 * 手数などの数値は rules.ts にある。道筋・名簿・出発の時差・目印の位置は generate.ts がシードから決める。
 *
 *  - 亥: 上の1列が築地塀で、中央が門（入れない）
 *  - 子: 目印は見た目だけ。辻に鬼火
 *  - 丑: 縦1列が川で、橋の1マスだけ渡れる。行列は川の上も進む。辻に送り狼
 *  - 寅: 松の木（通れないマス）が点々。辻に天狗。最後の3手で東の列から朝日が差す
 */
import { isInsideBoard, isSamePosition } from './position';
import type { Position } from './position';
import { HOUR_IDS, HOUR_RULES, PLAYER_START, SCORE } from './rules';
import type { HourId } from './rules';
import type { YokaiId } from './yokai';

/** 入れるのは ground と bridge だけ */
export type Terrain = 'ground' | 'wall' | 'gate' | 'river' | 'bridge' | 'pine';

/** 行列の1体。出発の時差（delay 手）のあと、道筋の先頭から1手に1マスずつ進む */
export type ProcessionMember = {
  readonly yokai: YokaiId;
  readonly delay: number;
};

/**
 * 辻の妖怪。
 *  - hi（鬼火）: 四角い周回路 loop を1手に1マス回る。0手目は loop[offset]。偶数手だけ現れる
 *  - okami（送り狼）: プレイヤーの2手前の位置をたどる（位置は turn.ts が状態から決める）
 *  - ten（天狗）: position から動かない
 */
export type Tsuji =
  | { readonly kind: 'hi'; readonly loop: ReadonlyArray<Position>; readonly offset: number }
  | { readonly kind: 'okami' }
  | { readonly kind: 'ten'; readonly position: Position };

export type River = {
  readonly column: number;
  readonly bridgeRow: number;
};

export type HourBoard = {
  readonly hour: HourId;
  readonly turnLimit: number;
  readonly playerStart: Position;
  readonly terrainAt: (position: Position) => Terrain;
  /** 行列の全員が通る道筋。隣り合うマスは上下左右に1マスだけ離れている */
  readonly path: ReadonlyArray<Position>;
  /** 行列の顔ぶれ。同じ妖怪は1体まで */
  readonly members: ReadonlyArray<ProcessionMember>;
  readonly tsuji: Tsuji | undefined;
  /** 最後の何手で朝日が差すか（0 なら差さない） */
  readonly sunriseTurns: number;
  /** この刻を生き延びたときの得点（最後の刻は、夜明けの点を含む） */
  readonly surviveBonus: number;
};

/** シードから決まる、盤面の中身 */
export type HourLayout = {
  readonly path: ReadonlyArray<Position>;
  readonly members: ReadonlyArray<ProcessionMember>;
  readonly tsuji?: Tsuji;
  readonly river?: River;
  readonly pines?: ReadonlyArray<Position>;
};

const GATE_X = 3;

// 亥の刻: 上の1列が築地塀で、中央が門
const boarTerrainAt = (position: Position): Terrain | undefined =>
  position.y !== 0 ? undefined : position.x === GATE_X ? 'gate' : 'wall';

const riverTerrainAt = (river: River | undefined, position: Position): Terrain | undefined =>
  river === undefined || position.x !== river.column
    ? undefined
    : position.y === river.bridgeRow
      ? 'bridge'
      : 'river';

const pineTerrainAt = (pines: ReadonlyArray<Position>, position: Position): Terrain | undefined =>
  pines.some((pine) => isSamePosition(pine, position)) ? 'pine' : undefined;

const isLastHour = (hour: HourId): boolean => hour === HOUR_IDS[HOUR_IDS.length - 1];

export const createHourBoard = (hour: HourId, layout: HourLayout): HourBoard => {
  const rule = HOUR_RULES[hour];
  const pines = layout.pines ?? [];
  return {
    hour,
    turnLimit: rule.turnLimit,
    playerStart: PLAYER_START,
    terrainAt: (position) =>
      (hour === 'boar' ? boarTerrainAt(position) : undefined) ??
      riverTerrainAt(layout.river, position) ??
      pineTerrainAt(pines, position) ??
      'ground',
    path: layout.path,
    members: layout.members,
    tsuji: layout.tsuji,
    sunriseTurns: rule.sunriseTurns,
    surviveBonus: SCORE.hourSurvived + (isLastHour(hour) ? SCORE.dawn : 0),
  };
};

/** 亥の刻の行列の顔ぶれ（名簿の順） */
export const BOAR_HOUR_ROSTER: ReadonlyArray<YokaiId> = ['oni', 'kasa', 'me', 'kitsune'];

/** 道筋と出発の時差（名簿の順）から、亥の刻の盤面を作る */
export const createBoarHour = (path: ReadonlyArray<Position>, delays: ReadonlyArray<number>): HourBoard =>
  createHourBoard('boar', {
    path,
    members: BOAR_HOUR_ROSTER.map((yokai, index) => ({ yokai, delay: delays[index] ?? 0 })),
  });

const WALKABLE: ReadonlyArray<Terrain> = ['ground', 'bridge'];

export const isWalkable = (board: HourBoard, position: Position): boolean =>
  isInsideBoard(position) && WALKABLE.includes(board.terrainAt(position));
