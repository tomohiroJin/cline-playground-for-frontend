/**
 * 日替わりの「護符の紋」。日付からシードを作り、左右対称か、上下左右に対称な 10×10 の紋を生成する
 * （design.md「進行と演出」）。
 * 左上の 5×5（左右対称だけの紋は、左半分の 10×5）を乱数で作って鏡映で広げ、推論だけで解けるようになるまで、
 * 対称な組のマスを反転させる。200回で解けなければ、検証済みの控えの紋から、シードの順に選ぶ。
 * 模様は乱数だけで作る。実在の寺社の紋や梵字は再現しない。
 */
import { computeClues } from './clues';
import type { Grid } from './grid';
import type { Puzzle } from './puzzles';
import { solvePuzzle } from './solver';
import { RESERVE_TALISMANS } from './talisman-reserve';

/** mirror: 左右対称／fourfold: 上下にも左右にも対称 */
export type TalismanSymmetry = 'mirror' | 'fourfold';

export type Talisman = {
  readonly grid: Grid;
  readonly symmetry: TalismanSymmetry;
  /** generated: その日のシードから生成できた／reserve: 控えの紋から選んだ */
  readonly source: 'generated' | 'reserve';
};

export const TALISMAN_SIZE = 10;
const HALF = TALISMAN_SIZE / 2;

/** 一意解になるまで反転を試す回数の上限 */
export const MAX_TALISMAN_ATTEMPTS = 200;

/** 塗りの比率の範囲。問題の品質ゲート2と同じ */
const MIN_FILL_RATIO = 0.3;
const MAX_FILL_RATIO = 0.7;
/** はじめに作る模様の、塗りの見込み */
const INITIAL_FILL_CHANCE = 0.55;

const pad = (value: number): string => String(value).padStart(2, '0');

/** 端末の暦での日付を、YYYY-MM-DD の文字列にする（日替わりの切り替わりは、端末の0時） */
export const toDateKey = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** 日付の文字列からシードを作る（FNV-1a、32ビット） */
export const createTalismanSeed = (dateKey: string): number =>
  [...dateKey].reduce((hash, char) => Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0, 2166136261);

/** シードから決まる乱数の列（mulberry32）。呼ぶたびに 0 以上 1 未満の値を返す */
const createRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

/** もとになる模様。fourfold は左上の 5×5、mirror は左半分の 10×5 */
type Base = ReadonlyArray<ReadonlyArray<boolean>>;

const mirrorIndex = (index: number): number => (index < HALF ? index : TALISMAN_SIZE - 1 - index);

/** もとになる模様を、鏡映で 10×10 に広げる */
const expand = (base: Base, symmetry: TalismanSymmetry): Grid =>
  Array.from({ length: TALISMAN_SIZE }, (_, row) =>
    Array.from(
      { length: TALISMAN_SIZE },
      (__, col) => base[symmetry === 'fourfold' ? mirrorIndex(row) : row]?.[mirrorIndex(col)] ?? false,
    ),
  );

const flipBase = (base: Base, row: number, col: number): Base =>
  base.map((cells, r) => cells.map((filled, c) => (r === row && c === col ? !filled : filled)));

const isFillRatioOk = (grid: Grid): boolean => {
  const filled = grid.flat().filter(Boolean).length;
  const ratio = filled / (TALISMAN_SIZE * TALISMAN_SIZE);
  return ratio >= MIN_FILL_RATIO && ratio <= MAX_FILL_RATIO;
};

/** 推論だけで解ける（＝一意解）で、塗りの比率も範囲内か */
export const isValidTalisman = (grid: Grid): boolean =>
  isFillRatioOk(grid) && solvePuzzle(computeClues(grid)).status === 'solved';

/** 控えの紋（左上の 5×5 の文字列）を 10×10 に広げる */
const expandReserve = (rows: ReadonlyArray<string>): Grid =>
  expand(
    rows.map((row) => [...row].map((cell) => cell === '#')),
    'fourfold',
  );

/** 推論が止まったマスのうち1つを選び、もとになる模様での位置にして返す。止まったマスが無ければ、どこか1マス */
const pickCellToFlip = (grid: Grid, base: Base, symmetry: TalismanSymmetry, random: () => number) => {
  const { cells } = solvePuzzle(computeClues(grid));
  const unknown = cells.flatMap((line, row) => line.flatMap((cell, col) => (cell === 'unknown' ? [{ row, col }] : [])));
  const picked = unknown[Math.floor(random() * unknown.length)];
  return picked === undefined
    ? { row: Math.floor(random() * base.length), col: Math.floor(random() * HALF) }
    : { row: symmetry === 'fourfold' ? mirrorIndex(picked.row) : picked.row, col: mirrorIndex(picked.col) };
};

/**
 * その日の護符の紋を作る。同じ日付なら、いつも同じ紋になる。
 * 試す回数の上限（maxAttempts）は、控えへの切り替えを検証するときだけ変える。
 */
export const generateTalisman = (dateKey: string, maxAttempts: number = MAX_TALISMAN_ATTEMPTS): Talisman => {
  const seed = createTalismanSeed(dateKey);
  const random = createRandom(seed);
  const symmetry: TalismanSymmetry = random() < 0.5 ? 'mirror' : 'fourfold';
  const baseRows = symmetry === 'fourfold' ? HALF : TALISMAN_SIZE;
  let base: Base = Array.from({ length: baseRows }, () =>
    Array.from({ length: HALF }, () => random() < INITIAL_FILL_CHANCE),
  );
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const grid = expand(base, symmetry);
    if (isValidTalisman(grid)) return { grid, symmetry, source: 'generated' };
    const target = pickCellToFlip(grid, base, symmetry, random);
    base = flipBase(base, target.row, target.col);
  }
  const reserve = RESERVE_TALISMANS[seed % RESERVE_TALISMANS.length] ?? [];
  return { grid: expandReserve(reserve), symmetry: 'fourfold', source: 'reserve' };
};

/** 控えの紋を、10×10 の絵として返す（検証用） */
export const listReserveTalismans = (): ReadonlyArray<Grid> => RESERVE_TALISMANS.map(expandReserve);

const TALISMAN_ID_PREFIX = 'talisman-';

/** 護符の紋の問題の id から、日付を取り出す。護符の紋でなければ undefined */
export const findTalismanDate = (puzzleId: string): string | undefined =>
  puzzleId.startsWith(TALISMAN_ID_PREFIX) ? puzzleId.slice(TALISMAN_ID_PREFIX.length) : undefined;

/** その日の護符の紋を、問題の形にする。id に日付を含めるので、日が変わると別の問題になる */
export const createTalismanPuzzle = (dateKey: string): Puzzle => {
  const { grid } = generateTalisman(dateKey);
  return {
    id: `${TALISMAN_ID_PREFIX}${dateKey}`,
    name: '護符の紋',
    hint: '',
    riddle: '',
    riddleOrder: '',
    solution: grid,
    clues: computeClues(grid),
  };
};
