import type { Grid } from './grid';
import {
  computeFillRatio,
  countCheckerboards,
  countEmptyLines,
  countIsolatedCells,
  inspectQuality,
} from './puzzle-quality-test-helpers';

const toGrid = (rows: ReadonlyArray<string>): Grid => rows.map((row) => [...row].map((cell) => cell === '#'));

/** 10×10 で、どのゲートにもかからない絵（左下が詰まった階段） */
const GOOD_ROWS = Array.from({ length: 10 }, (_, index) => '#'.repeat(index + 1).padEnd(10, '.'));

const replaceRow = (rows: ReadonlyArray<string>, index: number, row: string): ReadonlyArray<string> =>
  rows.map((original, i) => (i === index ? row : original));

describe('computeFillRatio（塗りの比率）', () => {
  it('塗ったマスの数を全マスの数で割った値を返す', () => {
    expect(computeFillRatio(toGrid(['##', '#.']))).toBe(0.75);
  });
});

describe('countEmptyLines（空の行・列）', () => {
  it('塗ったマスが1つも無い行と列の本数を合わせて数える', () => {
    expect(countEmptyLines(toGrid(['#.#', '...', '#.#']))).toBe(2);
  });
});

describe('countCheckerboards（2×2 の市松模様）', () => {
  it('斜め同士だけが塗られた 2×2 を数える', () => {
    expect(countCheckerboards(toGrid(['#.#', '.#.', '...']))).toBe(2);
  });

  it('塗りが隣り合う 2×2 は数えない', () => {
    expect(countCheckerboards(toGrid(['##', '.#']))).toBe(0);
  });
});

describe('countIsolatedCells（孤立した1マス）', () => {
  it('上下左右に塗ったマスが無い、塗ったマスを数える', () => {
    expect(countIsolatedCells(toGrid(['#..', '..#', '#.#']))).toBe(2);
  });
});

describe('inspectQuality（品質ゲート 1〜5）', () => {
  it('どのゲートにもかからない絵は、指摘が空になる', () => {
    expect(inspectQuality(toGrid(GOOD_ROWS))).toEqual([]);
  });

  it('推論だけで解けない絵を指摘する（ゲート1）', () => {
    const rows = replaceRow(replaceRow(GOOD_ROWS, 0, '#.......#.'), 1, '##.......#');

    expect(inspectQuality(toGrid(rows))).toContain('line-solvable');
  });

  it('塗りが 30% に満たない絵を指摘する（ゲート2）', () => {
    const rows = GOOD_ROWS.map((row, index) => (index < 2 ? row : '..........'));

    expect(inspectQuality(toGrid(rows))).toContain('fill-ratio');
  });

  it('塗りが 70% を超える絵を指摘する（ゲート2）', () => {
    const rows = GOOD_ROWS.map(() => '#########.');

    expect(inspectQuality(toGrid(rows))).toContain('fill-ratio');
  });

  it('空の行・列が 10×10 で3本以上ある絵を指摘する（ゲート3）', () => {
    const rows = GOOD_ROWS.map((row, index) => (index < 3 ? '..........' : row));

    expect(inspectQuality(toGrid(rows))).toContain('empty-lines');
  });

  it('最初の掃引で1マスも確定しない絵を指摘する（ゲート4）', () => {
    const rows = GOOD_ROWS.map((_, index) => '.'.repeat(index).concat('####').padEnd(10, '.').slice(0, 10));

    expect(inspectQuality(toGrid(rows))).toContain('first-sweep');
  });

  it('2×2 の市松模様が3か所以上ある絵を指摘する（ゲート5）', () => {
    const rows = replaceRow(replaceRow(GOOD_ROWS, 0, '#....#.#..'), 1, '##....#.#.');

    expect(inspectQuality(toGrid(rows))).toContain('checkerboards');
  });

  it('孤立した1マスが 10×10 で5個以上ある絵を指摘する（ゲート5）', () => {
    const rows = GOOD_ROWS.map((_, index) => (index % 2 === 0 ? '#.#.#.....' : '..........'));

    expect(inspectQuality(toGrid(rows))).toContain('isolated-cells');
  });

  it('15×15 では、空の行・列は3本まで認める（ゲート3）', () => {
    const rows = Array.from({ length: 15 }, (_, index) => (index < 3 ? '.'.repeat(15) : '#'.repeat(15)));

    expect(inspectQuality(toGrid(rows))).not.toContain('empty-lines');
  });
});
