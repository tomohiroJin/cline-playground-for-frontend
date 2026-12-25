/**
 * シードから刻ごとの盤面を作る（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * 決める順: 道筋の型 → 刻の名簿 → 出発の時差 → 辻の妖怪と目印の位置。
 * 乱数はここでだけ使い、すべてシードから決まる。
 *
 * 道筋は、右端の行 row から入って西へ進み、型ごとに折れる。
 *  - 十字 cross: 西へ → 南（または北）へ → 東へ戻り → 自分の道を横切って反対側の端まで
 *  - T字 tee:   西へ → 北へ上がって北の端（亥の刻は築地塀）に突き当たり → 端に沿って東か西の端まで
 *  - L字 ell:   西へ → 南へ折れて下の端まで
 *  - S字 ess:   西へ → 行を変えて → また西へ進んで左の端まで
 */
import { createHourBoard } from './hour-board';
import type { HourBoard, HourLayout, ProcessionMember, River, Tsuji } from './hour-board';
import { BOARD_SIZE, isSamePosition } from './position';
import type { Position } from './position';
import { deriveSeed, pickInt } from './rng';
import { GRAND_PROCESSION_EXTRA, HOUR_IDS, HOUR_RULES, PINE_COUNT, PLAYER_START, PROCESSION_GAP } from './rules';
import type { HourId, ProcessionScale } from './rules';
import type { YokaiId } from './yokai';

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

// north は、道筋が通れるいちばん北の行（亥の刻は塀のすぐ下の 1、ほかの刻は 0）
const PATH_BUILDERS: Readonly<Record<PathShape, (pick: Picker, north: number) => ReadonlyArray<Position>>> = {
  cross: (pick, north) => {
    const row = pick(north + 1, 5);
    const crossColumn = pick(2, 4);
    const turnColumn = pick(0, crossColumn - 1);
    // 南へ回れば北の塀の下まで、北へ回れば南の端まで抜ける
    const goesSouth = row === 5 ? false : row === north + 1 ? true : pick(0, 1) === 1;
    const loopRow = goesSouth ? pick(row + 1, SOUTH) : pick(north, row - 1);
    return connect([
      { x: EAST, y: row },
      { x: turnColumn, y: row },
      { x: turnColumn, y: loopRow },
      { x: crossColumn, y: loopRow },
      { x: crossColumn, y: goesSouth ? north : SOUTH },
    ]);
  },
  tee: (pick, north) => {
    const row = pick(north + 2, SOUTH);
    const column = pick(1, 5);
    const exitColumn = pick(0, 1) === 1 ? EAST : 0;
    return connect([
      { x: EAST, y: row },
      { x: column, y: row },
      { x: column, y: north },
      { x: exitColumn, y: north },
    ]);
  },
  ell: (pick, north) => {
    const row = pick(north, 4);
    const column = pick(0, 4);
    return connect([
      { x: EAST, y: row },
      { x: column, y: row },
      { x: column, y: SOUTH },
    ]);
  },
  ess: (pick, north) => {
    const row = pick(north, SOUTH);
    const shift = pick(1, SOUTH - north);
    // row と違う行へ移る
    const nextRow = north + ((row - north + shift) % (SOUTH - north + 1));
    const column = pick(2, 4);
    return connect([
      { x: EAST, y: row },
      { x: column, y: row },
      { x: column, y: nextRow },
      { x: 0, y: nextRow },
    ]);
  },
};

type HourRoster = {
  /** 必ず出る妖怪 */
  readonly required: ReadonlyArray<YokaiId>;
  /** 残りを選ぶ候補 */
  readonly pool: ReadonlyArray<YokaiId>;
  /** 大行列のときに、足す1体を選ぶ候補（次の刻から出るはずの妖怪が、ひと足早く出る） */
  readonly grandPool: ReadonlyArray<YokaiId>;
};

/** 行列に出る妖怪（名簿の順）。古い順に、刻が進むと増える */
const PROCESSION_BY_HOUR: Readonly<Record<HourId, HourRoster>> = {
  boar: { required: ['oni', 'kasa', 'me', 'kitsune'], pool: [], grandPool: ['wa'] },
  rat: { required: ['oni', 'kasa', 'wa', 'me', 'kitsune'], pool: [], grandPool: ['kubi'] },
  ox: { required: ['oni', 'kasa', 'wa', 'me', 'kubi', 'kitsune'], pool: [], grandPool: ['biwa', 'neko'] },
  // 寅の刻は、新しい3体（琵・猫・鵺）が必ず出て、残りを前の刻までの6体から選ぶ（大行列では、選ぶ数が1つ増える）
  tiger: {
    required: ['biwa', 'neko', 'nue'],
    pool: ['oni', 'kasa', 'wa', 'me', 'kubi', 'kitsune'],
    grandPool: ['oni', 'kasa', 'wa', 'me', 'kubi', 'kitsune'],
  },
};

/** 行列の並び順（名簿の順。鵺は最後尾） */
const PROCESSION_ORDER: ReadonlyArray<YokaiId> = ['oni', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'nue'];

// candidates から count 個を、乱数で選ぶ（選んだ順）
const pickSome = <T>(pick: Picker, candidates: ReadonlyArray<T>, count: number): ReadonlyArray<T> =>
  Array.from({ length: Math.min(count, candidates.length) }).reduce<{ readonly rest: ReadonlyArray<T>; readonly chosen: ReadonlyArray<T> }>(
    ({ rest, chosen }) => {
      const index = pick(0, rest.length - 1);
      return { rest: rest.filter((_, at) => at !== index), chosen: [...chosen, rest[index]] };
    },
    { rest: candidates, chosen: [] }
  ).chosen;

const pickRoster = (pick: Picker, hour: HourId, scale: ProcessionScale): ReadonlyArray<YokaiId> => {
  const { required, pool, grandPool } = PROCESSION_BY_HOUR[hour];
  const usual = pickSome(pick, pool, HOUR_RULES[hour].processionSize - required.length);
  // ふだんの盤面の乱数の順を変えないよう、大行列のぶんは、ふだんのぶんを選んだあとに選ぶ
  const extra =
    scale === 'grand'
      ? pickSome(pick, grandPool.filter((yokai) => !usual.includes(yokai)), GRAND_PROCESSION_EXTRA)
      : [];
  return PROCESSION_ORDER.filter((yokai) => required.includes(yokai) || usual.includes(yokai) || extra.includes(yokai));
};

// 先頭は0手目。後ろは、前の妖怪より何手か遅れて入る
const pickMembers = (pick: Picker, roster: ReadonlyArray<YokaiId>): ReadonlyArray<ProcessionMember> => {
  const maxGap = roster.length >= PROCESSION_GAP.crowdedFrom ? PROCESSION_GAP.maxWhenCrowded : PROCESSION_GAP.max;
  return roster.slice(1).reduce<ReadonlyArray<ProcessionMember>>(
    (members, yokai) => [...members, { yokai, delay: members[members.length - 1].delay + pick(PROCESSION_GAP.min, maxGap) }],
    [{ yokai: roster[0], delay: 0 }]
  );
};

const ALL_CELLS: ReadonlyArray<Position> = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
  x: index % BOARD_SIZE,
  y: Math.floor(index / BOARD_SIZE),
}));

const isAmong = (cells: ReadonlyArray<Position>, position: Position): boolean =>
  cells.some((cell) => isSamePosition(cell, position));

// 鬼火の周回路: 四角の周りを時計回りに1周するマスの並び
const pickHiLoop = (pick: Picker): Tsuji => {
  const left = pick(0, 3);
  const top = pick(0, 3);
  const right = left + pick(2, 3);
  const bottom = top + pick(2, 3);
  const loop = connect([
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
    { x: left, y: top },
  ]).slice(0, -1);
  return { kind: 'hi', loop, offset: pick(0, loop.length - 1) };
};

// 道筋とプレイヤーの開始位置を除いたマス
const freeCellsOf = (path: ReadonlyArray<Position>): ReadonlyArray<Position> =>
  ALL_CELLS.filter((cell) => !isAmong(path, cell) && !isSamePosition(cell, PLAYER_START));

// 堀川: 開始位置の列を除く縦1列。橋は1マスだけ
const RIVER_COLUMNS: ReadonlyArray<number> = [1, 2, 4, 5];

const pickRiver = (pick: Picker): River => ({
  column: RIVER_COLUMNS[pick(0, RIVER_COLUMNS.length - 1)],
  bridgeRow: pick(0, BOARD_SIZE - 1),
});

type Features = Pick<HourLayout, 'tsuji' | 'river' | 'pines'>;

// 辻の妖怪と、通行に関わる目印
const FEATURE_PICKERS: Readonly<Record<HourId, (pick: Picker, path: ReadonlyArray<Position>) => Features>> = {
  boar: () => ({}),
  rat: (pick) => ({ tsuji: pickHiLoop(pick) }),
  ox: (pick) => ({ tsuji: { kind: 'okami' }, river: pickRiver(pick) }),
  tiger: (pick, path) => {
    const [tengu, ...pines] = pickSome(pick, freeCellsOf(path), 1 + PINE_COUNT);
    return { tsuji: { kind: 'ten', position: tengu }, pines };
  },
};

// 呼ぶたびに次の番号の乱数を使う。番号は呼んだ順で決まるので、同じシードなら同じ並びになる
const createPicker = (seed: number): Picker => {
  const counter = { next: 0 };
  return (min, max) => {
    counter.next += 1;
    return pickInt(seed, counter.next, min, max);
  };
};

// 刻ごとに別のシードを使う（亥の刻は、もとのシードのまま）
const HOUR_SEED_SALT = 0x100;

const hourSeedOf = (seed: number, hour: HourId): number => {
  const hourIndex = HOUR_IDS.indexOf(hour);
  return hourIndex === 0 ? seed : deriveSeed(seed, HOUR_SEED_SALT + hourIndex);
};

/** シードから、hour の刻の盤面を作る。attempt は作り直しの回数。scale が grand なら、行列が1体多い（大行列） */
export const generateHour = (seed: number, hour: HourId, attempt = 0, scale: ProcessionScale = 'usual'): GeneratedBoard => {
  const pick = createPicker(deriveSeed(hourSeedOf(seed, hour), attempt));
  const shape = PATH_SHAPES[pick(0, PATH_SHAPES.length - 1)];
  const path = PATH_BUILDERS[shape](pick, hour === 'boar' ? 1 : 0);
  const members = pickMembers(pick, pickRoster(pick, hour, scale));
  const features = FEATURE_PICKERS[hour](pick, path);
  return { seed, attempt, shape, board: createHourBoard(hour, { path, members, ...features }) };
};

export const generateBoarHour = (seed: number, attempt = 0): GeneratedBoard => generateHour(seed, 'boar', attempt);
