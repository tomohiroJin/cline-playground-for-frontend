/**
 * 新しい形を見覚えた手で大きく出す墨絵を、盤面のどこに置くか（マスの数で表す）。
 *  - 盤面の外へはみ出さない（画面に横スクロールを作らない）
 *  - 童のいるマスには重ねない。1体なら、童から見て妖怪のいる側に置く。端で入りきらなければ、童の上か下（左か右）へ回す
 *  - 1体なら、得点の理由の札（gain-label-spot.ts）にも重ねない。ずらす余地がない端では、札を上に重ねる
 *  - 1手で2体以上を見覚えたら、童の上か下に、横1列で同時に出す。並びは盤面の左右の順。3体からは、盤面の幅に収まるよう小さくする
 */
import { BOARD_SIZE } from '../domain/position';
import type { Position } from '../domain/position';
import { LABEL_COLUMNS } from './gain-label-spot';
import type { LabelSpot } from './gain-label-spot';

/** 大きな墨絵の一辺（マスの数） */
export const BLOOM_CELLS = 2.7;

export type BloomSpot = {
  readonly left: number;
  readonly top: number;
  readonly size: number;
};

type Side = 'above' | 'below' | 'left' | 'right';

const clampToBoard = (start: number, length: number): number => Math.min(Math.max(start, 0), BOARD_SIZE - length);

const hasRoom = (side: Side, player: Position, size: number): boolean =>
  ({
    above: player.y >= size,
    below: BOARD_SIZE - (player.y + 1) >= size,
    left: player.x >= size,
    right: BOARD_SIZE - (player.x + 1) >= size,
  })[side];

// 入る側を、望む順に探す。上下（左右）のどちらかには、いつも入る
const sidesFor = (player: Position, yokai: Position): ReadonlyArray<Side> => {
  if (yokai.x < player.x) return ['left', 'above', 'below'];
  if (yokai.x > player.x) return ['right', 'above', 'below'];
  if (yokai.y > player.y) return ['below', 'right', 'left'];
  return ['above', 'right', 'left'];
};

// 札に重なっていたら、童の側を保ったまま、入る範囲でいちばん近い所へずらす
const avoidLabel = (spot: BloomSpot, side: Side, label: LabelSpot): BloomSpot => {
  const { left, top, size } = spot;
  const isClear =
    left + size <= label.column || label.column + LABEL_COLUMNS <= left || top + size <= label.row || label.row + 1 <= top;
  if (isClear) return spot;
  const isBeside = side === 'left' || side === 'right';
  const current = isBeside ? top : left;
  const [nearest] = (isBeside ? [label.row + 1, label.row - size] : [label.column + LABEL_COLUMNS, label.column - size])
    .filter((start) => start >= 0 && start + size <= BOARD_SIZE)
    .sort((a, b) => Math.abs(a - current) - Math.abs(b - current));
  if (nearest === undefined) return spot;
  return isBeside ? { ...spot, top: nearest } : { ...spot, left: nearest };
};

const placeOne = (player: Position, yokai: Position, label: LabelSpot | undefined): BloomSpot => {
  const size = BLOOM_CELLS;
  const side = sidesFor(player, yokai).find((one) => hasRoom(one, player, size)) ?? 'above';
  const beside = {
    left: clampToBoard(yokai.x + 0.5 - size / 2, size),
    top: clampToBoard(yokai.y + 0.5 - size / 2, size),
    size,
  };
  const touching = {
    left: { left: player.x - size },
    right: { left: player.x + 1 },
    above: { top: player.y - size },
    below: { top: player.y + 1 },
  };
  const spot = { ...beside, ...touching[side] };
  return label ? avoidLabel(spot, side, label) : spot;
};

/** 直前の手で見覚えた妖怪のマス（渡した順）に、墨絵の置き場所を返す */
export const bloomSpotsOf = (player: Position, yokai: ReadonlyArray<Position>, label?: LabelSpot): ReadonlyArray<BloomSpot> => {
  if (yokai.length <= 1) return yokai.map((one) => placeOne(player, one, label));

  const size = Math.min(BLOOM_CELLS, BOARD_SIZE / yokai.length);
  const top = hasRoom('above', player, size) ? player.y - size : player.y + 1;
  const width = size * yokai.length;
  const middle = yokai.reduce((total, { x }) => total + x + 0.5, 0) / yokai.length;
  const start = clampToBoard(middle - width / 2, width);
  const fromLeft = yokai.map((_, index) => index).sort((a, b) => yokai[a].x - yokai[b].x || a - b);
  return yokai.map((_, index) => ({ left: start + fromLeft.indexOf(index) * size, top, size }));
};
