/**
 * 妖怪ごとの危険マスの形（.docs/hyakki-20261225-01/design.md「2. 名簿」）。
 * 形は「妖怪のいるマスからのずれ」で表す。妖怪のいるマスそのものも危険に含める。
 */
import { DIRECTION_OFFSETS, scalePosition } from './position';
import type { Position } from './position';

/** 亥の刻に出る4体。並びは名簿の順（行列の先頭 → 末尾） */
export const YOKAI_IDS = ['oni', 'kasa', 'me', 'kitsune'] as const;

export type YokaiId = (typeof YOKAI_IDS)[number];

export type DangerContext = {
  /** 進行方向（1マスぶんのずれ） */
  readonly heading: Position;
  /** 済んだ手数。目の視線の向きを決める */
  readonly step: number;
};

const SELF: Position = { x: 0, y: 0 };

const SURROUNDING: ReadonlyArray<Position> = [-1, 0, 1]
  .flatMap((y) => [-1, 0, 1].map((x) => ({ x, y })))
  .filter((offset) => offset.x !== 0 || offset.y !== 0);

const DIAGONALS: ReadonlyArray<Position> = SURROUNDING.filter((offset) => offset.x !== 0 && offset.y !== 0);

const aheadTwo = (direction: Position): ReadonlyArray<Position> => [direction, scalePosition(direction, 2)];

// 北から始めて時計回り
const GAZE_CYCLE: ReadonlyArray<Position> = [
  DIRECTION_OFFSETS.up,
  DIRECTION_OFFSETS.right,
  DIRECTION_OFFSETS.down,
  DIRECTION_OFFSETS.left,
];

/** 目の視線の向き。0手目は北で、毎手、時計回りに90度回る */
export const gazeOffsetAt = (step: number): Position => GAZE_CYCLE[step % GAZE_CYCLE.length];

const DANGER_SHAPES: Readonly<Record<YokaiId, (context: DangerContext) => ReadonlyArray<Position>>> = {
  oni: () => SURROUNDING,
  kasa: ({ heading }) => aheadTwo(heading),
  me: ({ step }) => aheadTwo(gazeOffsetAt(step)),
  kitsune: () => DIAGONALS,
};

export const dangerOffsetsOf = (yokai: YokaiId, context: DangerContext): ReadonlyArray<Position> => [
  SELF,
  ...DANGER_SHAPES[yokai](context),
];
