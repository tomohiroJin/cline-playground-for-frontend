/**
 * シードから亥の刻の盤面を作る（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * 決める順: 道筋の型 → 名簿（亥の刻は固定の4体）→ 出発の時差。
 * 乱数はここでだけ使い、すべてシードから決まる。
 *
 * 道筋は、右端（大宮大路）の行 row から入って西へ進み、型ごとに折れる。
 *  - 十字 cross: 西へ → 南（または北）へ → 東へ戻り → 自分の道を横切って反対側の端まで
 *  - T字 tee:   西へ → 北へ上がって築地塀に突き当たり → 塀に沿って東か西の端まで
 *  - L字 ell:   西へ → 南へ折れて下の端まで
 *  - S字 ess:   西へ → 行を変えて → また西へ進んで左の端まで
 */
import { BOAR_HOUR_ROSTER, createBoarHour } from './boar-hour';
import type { HourBoard } from './boar-hour';
import { BOARD_SIZE } from './position';
import type { Position } from './position';
import { deriveSeed, pickInt } from './rng';

export const PATH_SHAPES = ['cross', 'tee', 'ell', 'ess'] as const;

export type PathShape = (typeof PATH_SHAPES)[number];

export type GeneratedBoard = {
  readonly seed: number;
  /** 採用条件に合わずに作り直した回数 */
  readonly attempt: number;
  readonly shape: PathShape;
  readonly board: HourBoard;
};

const EAST = BOARD_SIZE - 1;
const SOUTH = BOARD_SIZE - 1;
/** 塀のすぐ下の行 */
const NORTH = 1;

/** n 番目の乱数で min〜max の整数を選ぶ */
type Picker = (min: number, max: number) => number;

const range = (from: number, to: number): ReadonlyArray<number> =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => from + Math.sign(to - from) * index);

// 縦か横にまっすぐ並んだ2点のあいだのマス（両端を含む）
const segment = (from: Position, to: Position): ReadonlyArray<Position> =>
  from.x === to.x ? range(from.y, to.y).map((y) => ({ x: from.x, y })) : range(from.x, to.x).map((x) => ({ x, y: from.y }));

// 曲がり角の点を順につないで道筋にする
const connect = (corners: ReadonlyArray<Position>): ReadonlyArray<Position> =>
  corners.slice(1).flatMap((corner, index) => segment(corners[index], corner).slice(index === 0 ? 0 : 1));

const PATH_BUILDERS: Readonly<Record<PathShape, (pick: Picker) => ReadonlyArray<Position>>> = {
  cross: (pick) => {
    const row = pick(2, 5);
    const crossColumn = pick(2, 4);
    const turnColumn = pick(0, crossColumn - 1);
    // 南へ回れば北の塀の下まで、北へ回れば南の端まで抜ける
    const goesSouth = row === 5 ? false : row === 2 ? true : pick(0, 1) === 1;
    const loopRow = goesSouth ? pick(row + 1, SOUTH) : pick(NORTH, row - 1);
    return connect([
      { x: EAST, y: row },
      { x: turnColumn, y: row },
      { x: turnColumn, y: loopRow },
      { x: crossColumn, y: loopRow },
      { x: crossColumn, y: goesSouth ? NORTH : SOUTH },
    ]);
  },
  tee: (pick) => {
    const row = pick(3, SOUTH);
    const column = pick(1, 5);
    const exitColumn = pick(0, 1) === 1 ? EAST : 0;
    return connect([
      { x: EAST, y: row },
      { x: column, y: row },
      { x: column, y: NORTH },
      { x: exitColumn, y: NORTH },
    ]);
  },
  ell: (pick) => {
    const row = pick(NORTH, 4);
    const column = pick(0, 4);
    return connect([
      { x: EAST, y: row },
      { x: column, y: row },
      { x: column, y: SOUTH },
    ]);
  },
  ess: (pick) => {
    const row = pick(NORTH, SOUTH);
    const shift = pick(1, SOUTH - NORTH);
    // row と違う行へ移る
    const nextRow = NORTH + ((row - NORTH + shift) % (SOUTH - NORTH + 1));
    const column = pick(2, 4);
    return connect([
      { x: EAST, y: row },
      { x: column, y: row },
      { x: column, y: nextRow },
      { x: 0, y: nextRow },
    ]);
  },
};

const MIN_GAP = 1;
const MAX_GAP = 3;

// 先頭は0手目。後ろは、前の妖怪より 1〜3 手遅れて入る
const pickDelays = (pick: Picker): ReadonlyArray<number> =>
  BOAR_HOUR_ROSTER.slice(1).reduce<ReadonlyArray<number>>(
    (delays) => [...delays, delays[delays.length - 1] + pick(MIN_GAP, MAX_GAP)],
    [0]
  );

// 呼ぶたびに次の番号の乱数を使う。番号は呼んだ順で決まるので、同じシードなら同じ並びになる
const createPicker = (seed: number): Picker => {
  const counter = { next: 0 };
  return (min, max) => {
    counter.next += 1;
    return pickInt(seed, counter.next, min, max);
  };
};

export const generateBoarHour = (seed: number, attempt = 0): GeneratedBoard => {
  const pick = createPicker(deriveSeed(seed, attempt));
  const shape = PATH_SHAPES[pick(0, PATH_SHAPES.length - 1)];
  const path = PATH_BUILDERS[shape](pick);
  const delays = pickDelays(pick);
  return { seed, attempt, shape, board: createBoarHour(path, delays) };
};
