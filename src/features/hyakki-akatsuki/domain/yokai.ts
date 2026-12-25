/**
 * 名簿の12体と、妖怪ごとの危険マスの形（.docs/hyakki-20261225-01/design.md「2. 名簿」）。
 * 形は「妖怪のいるマスからのずれ」で表す。妖怪のいるマスそのものも危険に含める（送り狼を除く）。
 */
import { DIRECTION_OFFSETS, addPosition, scalePosition } from './position';
import type { Position } from './position';
import { TEN_REACH } from './rules';

/** 名簿の順（並びは固定） */
export const YOKAI_IDS = [
  'oni',
  'hi',
  'kasa',
  'biwa',
  'wa',
  'me',
  'kubi',
  'kitsune',
  'neko',
  'okami',
  'ten',
  'nue',
] as const;

export type YokaiId = (typeof YOKAI_IDS)[number];

/** 行列: 見えている道筋を進む。辻: 道筋の外で、それぞれの決まりで動く */
export type YokaiKind = 'procession' | 'tsuji';

const TSUJI_IDS: ReadonlyArray<YokaiId> = ['hi', 'okami', 'ten'];

export const yokaiKindOf = (yokai: YokaiId): YokaiKind => (TSUJI_IDS.includes(yokai) ? 'tsuji' : 'procession');

/** 名簿の番号（0から）。見覚えた種を1つの数にまとめるときのビットの位置に使う */
export const yokaiIndexOf = (yokai: YokaiId): number => YOKAI_IDS.indexOf(yokai);

export type DangerContext = {
  /** 進行方向（1マスぶんのずれ）。辻の妖怪では使わない */
  readonly heading: Position;
  /** 済んだ手数。目の視線の向きと、首の長さを決める */
  readonly step: number;
};

const SELF: Position = { x: 0, y: 0 };

const SURROUNDING: ReadonlyArray<Position> = [-1, 0, 1]
  .flatMap((y) => [-1, 0, 1].map((x) => ({ x, y })))
  .filter((offset) => offset.x !== 0 || offset.y !== 0);

const DIAGONALS: ReadonlyArray<Position> = SURROUNDING.filter((offset) => offset.x !== 0 && offset.y !== 0);

const ORTHOGONALS: ReadonlyArray<Position> = Object.values(DIRECTION_OFFSETS);

// direction の向きに 1〜length マス
const line = (direction: Position, length: number): ReadonlyArray<Position> =>
  Array.from({ length }, (_, index) => scalePosition(direction, index + 1));

/** 進行方向の左（y は南が正なので、西へ進むときの左は南） */
export const leftOf = (heading: Position): Position => ({ x: heading.y, y: 0 - heading.x });

const rightOf = (heading: Position): Position => ({ x: 0 - heading.y, y: heading.x });

// 北から始めて時計回り
const GAZE_CYCLE: ReadonlyArray<Position> = [
  DIRECTION_OFFSETS.up,
  DIRECTION_OFFSETS.right,
  DIRECTION_OFFSETS.down,
  DIRECTION_OFFSETS.left,
];

/** 目の視線の向き。0手目は北で、毎手、時計回りに90度回る */
export const gazeOffsetAt = (step: number): Position => GAZE_CYCLE[step % GAZE_CYCLE.length];

const NECK_CYCLE: ReadonlyArray<number> = [0, 1, 2, 3, 2, 1];

/** 首の長さ。0手目は0で、0→1→2→3→2→1 をくり返す */
export const neckLengthAt = (step: number): number => NECK_CYCLE[step % NECK_CYCLE.length];

const DANGER_SHAPES: Readonly<Record<YokaiId, (context: DangerContext) => ReadonlyArray<Position>>> = {
  oni: () => SURROUNDING,
  hi: () => ORTHOGONALS,
  kasa: ({ heading }) => line(heading, 2),
  biwa: ({ heading }) => [...line(leftOf(heading), 2), ...line(rightOf(heading), 2)],
  wa: ({ heading }) => line(heading, 3),
  me: ({ step }) => line(gazeOffsetAt(step), 2),
  kubi: ({ heading, step }) => line(leftOf(heading), neckLengthAt(step)),
  kitsune: () => DIAGONALS,
  // 前方の桂馬の位置（2マス前の、左右）
  neko: ({ heading }) => [leftOf(heading), rightOf(heading)].map((side) => addPosition(scalePosition(heading, 2), side)),
  okami: () => [],
  ten: () => ORTHOGONALS.map((direction) => scalePosition(direction, TEN_REACH)),
  nue: () => ORTHOGONALS.flatMap((direction) => line(direction, 2)),
};

// 送り狼はプレイヤーのあとをつけるだけで、いるマスも危険にならない
const hasDangerousBody = (yokai: YokaiId): boolean => yokai !== 'okami';

export const dangerOffsetsOf = (yokai: YokaiId, context: DangerContext): ReadonlyArray<Position> => [
  ...(hasDangerousBody(yokai) ? [SELF] : []),
  ...DANGER_SHAPES[yokai](context),
];
