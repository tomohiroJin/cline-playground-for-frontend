/**
 * 灰燼の城壁 - 本番6ステージのマップ（反復7 段階3・設計書 §4）
 *
 * 座標の出どころは `docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage3-maps-draft.py`
 * の `MAPS`（本人確認済みの案。涸れ沢だけ作り手チェックで直した版）。
 * 盤面はすべて 9×7、砦はすべて (8,3)。`PLAINS_MAP` は凍結したまま別に残す。
 */
import type { CellPos, StageMap } from './stage-map';

const WIDTH = 9;
const HEIGHT = 7;

/** 全マップ共通の砦 */
const FORTRESS: CellPos = { x: 8, y: 3 };

/** 行 y を x0 から x1 まで（両端を含む）たどる */
const row = (y: number, x0: number, x1: number): CellPos[] => {
  const step = x1 >= x0 ? 1 : -1;
  const out: CellPos[] = [];
  for (let x = x0; x !== x1 + step; x += step) out.push({ x, y });
  return out;
};

/** 列 x を y0 から y1 まで（両端を含む）たどる */
const col = (x: number, y0: number, y1: number): CellPos[] => {
  const step = y1 >= y0 ? 1 : -1;
  const out: CellPos[] = [];
  for (let y = y0; y !== y1 + step; y += step) out.push({ x, y });
  return out;
};

/** 区間をつなぐ。継ぎ目で同じセルが続いたら1つにする */
const join = (...parts: readonly CellPos[][]): CellPos[] =>
  parts.flat().reduce<CellPos[]>((out, c) => {
    const last = out[out.length - 1];
    if (!last || last.x !== c.x || last.y !== c.y) out.push(c);
    return out;
  }, []);

const at = (x: number, y: number): CellPos => ({ x, y });

/** 層1 隘路: 西から砦へまっすぐの1レーン。高台は道の両脇に互い違い */
export const NARROWS_MAP: StageMap = {
  id: 'narrows',
  name: '隘路',
  width: WIDTH,
  height: HEIGHT,
  lanes: [row(3, 0, 8)],
  laneNames: ['西'],
  highGround: [at(2, 2), at(4, 4), at(6, 2)],
  slowCells: [],
};

/**
 * 層1 涸れ沢: 北と南から下りて、砦の真上 (8,2)・真下 (8,4) から入る
 *
 * 本人に見せた案は (7,3) を両レーンで共有していた。壁1つで両方を止められるので、
 * 砦以外のセルを共有しない形に直した（設計書 §4 の注）。
 */
export const DRY_CREEK_MAP: StageMap = {
  id: 'dry-creek',
  name: '涸れ沢',
  width: WIDTH,
  height: HEIGHT,
  lanes: [join(col(3, 0, 2), row(2, 3, 8), [FORTRESS]), join(col(3, 6, 4), row(4, 3, 8), [FORTRESS])],
  laneNames: ['北', '南'],
  highGround: [at(5, 3)],
  slowCells: [],
};

/** 層2 石切場: 上下の端を長く回る2レーン。中央に高台が多い */
export const QUARRY_MAP: StageMap = {
  id: 'quarry',
  name: '石切場',
  width: WIDTH,
  height: HEIGHT,
  lanes: [join(row(1, 0, 8), col(8, 1, 3)), join(row(5, 0, 8), col(8, 5, 3))],
  laneNames: ['北', '南'],
  highGround: [at(1, 3), at(3, 3), at(5, 3), at(3, 0), at(5, 6), at(2, 2), at(6, 4)],
  slowCells: [],
};

/**
 * 層2 鴉の谷: 北と南が (4,3) で合流し、(4,3)〜(8,3) を共有する
 *
 * 共有区間は壁1つで両レーンを止められる形だが、本人確認済みの形なので変えない
 * （段階4 の判定を読むときの申し送り。設計書 §7.1）。
 */
export const RAVEN_VALLEY_MAP: StageMap = {
  id: 'raven-valley',
  name: '鴉の谷',
  width: WIDTH,
  height: HEIGHT,
  lanes: [
    join(row(1, 0, 4), col(4, 1, 3), row(3, 4, 8)),
    join(row(5, 0, 4), col(4, 5, 3), row(3, 4, 8)),
  ],
  laneNames: ['北', '南'],
  highGround: [at(2, 3)],
  slowCells: [at(5, 3), at(6, 3)],
};

/**
 * 層3 城下: 3レーン。北と南は砦の真上・真下 (8,2)・(8,4) から、中は左 (7,3) から入る
 *
 * 北の (8,2) と中の (7,3) は斜めで縦に隣り合わない（親設計書 §5.4 の制約）。
 */
export const CASTLE_TOWN_MAP: StageMap = {
  id: 'castle-town',
  name: '城下',
  width: WIDTH,
  height: HEIGHT,
  lanes: [join(row(0, 0, 8), col(8, 0, 3)), row(3, 0, 8), join(row(6, 0, 8), col(8, 6, 3))],
  laneNames: ['北', '中', '南'],
  highGround: [at(3, 2), at(5, 4)],
  slowCells: [at(4, 3)],
};

/** 層3 灰の丘: 北と南が上下対称に蛇行する16マスの2レーン */
export const ASH_HILL_MAP: StageMap = {
  id: 'ash-hill',
  name: '灰の丘',
  width: WIDTH,
  height: HEIGHT,
  lanes: [
    join(
      row(0, 0, 2), col(2, 0, 2), row(2, 2, 4), col(4, 2, 0),
      row(0, 4, 6), col(6, 0, 2), row(2, 6, 8), col(8, 2, 3)
    ),
    join(
      row(6, 0, 2), col(2, 6, 4), row(4, 2, 4), col(4, 4, 6),
      row(6, 4, 6), col(6, 6, 4), row(4, 6, 8), col(8, 4, 3)
    ),
  ],
  laneNames: ['北', '南'],
  highGround: [at(3, 3), at(5, 3), at(1, 3)],
  slowCells: [at(3, 2), at(5, 6)],
};

/** 6マップ（ステージの順: 層1 → 層3） */
export const STAGE_MAPS: readonly StageMap[] = [
  NARROWS_MAP,
  DRY_CREEK_MAP,
  QUARRY_MAP,
  RAVEN_VALLEY_MAP,
  CASTLE_TOWN_MAP,
  ASH_HILL_MAP,
];
