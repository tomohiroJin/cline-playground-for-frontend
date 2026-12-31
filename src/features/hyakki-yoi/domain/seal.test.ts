import type { Board, Mark } from './board';
import type { Grid } from './grid';
import { computePaintProgress, countUntilMitate, decideSeal, forecastSeal, MITATE_OPEN_RATIO, pickBetterMitate, SEAL_LABELS, SEAL_THRESHOLDS } from './seal';

const SYMBOLS: Readonly<Record<string, Mark>> = { '#': 'filled', x: 'crossed', '.': 'blank' };

const toBoard = (rows: ReadonlyArray<string>): Board =>
  rows.map((row) => [...row].map((symbol) => SYMBOLS[symbol] ?? 'blank'));

const toGrid = (rows: ReadonlyArray<string>): Grid => rows.map((row) => [...row].map((cell) => cell === '#'));

/** 塗るべきマスは4つ */
const SOLUTION = toGrid(['##.', '#..', '..#']);

describe('pickBetterMitate（朱印の良いほうを残す）', () => {
  const SUMI = { missCount: 1, hitProgress: 0.3 };
  const SHU = { missCount: 0, hitProgress: 0.6 };
  const KINSHU = { missCount: 0, hitProgress: 0.3 };

  it.each([
    ['墨のあとに朱', SUMI, SHU, SHU],
    ['金朱のあとに墨', KINSHU, SUMI, KINSHU],
    ['朱のあとに金朱', SHU, KINSHU, KINSHU],
    ['朱のあとに朱（先のものを残す）', SHU, { ...SHU, hitProgress: 0.7 }, SHU],
  ])('%s', (_, first, second, expected) => {
    expect(pickBetterMitate(first, second)).toEqual(expected);
  });
});

describe('computePaintProgress（塗り進み具合）', () => {
  it('何も塗っていなければ 0 になる', () => {
    expect(computePaintProgress(toBoard(['...', '...', '...']), SOLUTION)).toBe(0);
  });

  it('正しく塗ったマス数を、塗るべき総マス数で割った値になる', () => {
    expect(computePaintProgress(toBoard(['#..', '#..', '...']), SOLUTION)).toBe(0.5);
  });

  it('塗るべきでないマスの塗りは、進み具合に数えない', () => {
    expect(computePaintProgress(toBoard(['#.#', '.#.', '...']), SOLUTION)).toBe(0.25);
  });

  it('×は進み具合に数えない', () => {
    expect(computePaintProgress(toBoard(['#x.', 'x..', '...']), SOLUTION)).toBe(0.25);
  });

  it('すべて正しく塗ると 1 になる', () => {
    expect(computePaintProgress(toBoard(['##.', '#..', '..#']), SOLUTION)).toBe(1);
  });
});

describe('decideSeal（朱印）', () => {
  it('境目は 50% と 80%（仮の値。decisions.md）', () => {
    expect(SEAL_THRESHOLDS).toEqual({ shu: 0.5, sumi: 0.8 });
  });

  it.each([
    ['0%', 0, 'kinshu'],
    ['50% のすぐ下', 0.49, 'kinshu'],
    ['ちょうど 50%', 0.5, 'shu'],
    ['80% のすぐ下', 0.79, 'shu'],
    ['ちょうど 80%', 0.8, 'sumi'],
    ['100%', 1, 'sumi'],
  ] as const)('外さずに、塗り進み具合 %s で見立てに正解すると %s になる', (_, progress, expected) => {
    expect(decideSeal({ missCount: 0, hitProgress: progress })).toBe(expected);
  });

  it('一度でも外していれば、早く正解しても墨になる', () => {
    expect(decideSeal({ missCount: 1, hitProgress: 0.1 })).toBe('sumi');
  });

  it('見立てに正解しないまま写し終えたら墨になる', () => {
    expect(decideSeal({ missCount: 0, hitProgress: undefined })).toBe('sumi');
  });

  it('朱印の呼び名は 金朱・朱・墨', () => {
    expect(SEAL_LABELS).toEqual({ kinshu: '金朱', shu: '朱', sumi: '墨' });
  });
});

describe('forecastSeal（いま当てたときの朱印の目安）', () => {
  const NO_MISS = { missCount: 0, hitProgress: undefined };

  it.each([
    ['半分より前', ['#..', '...', '...'], 'kinshu'],
    ['半分', ['#..', '#..', '...'], 'shu'],
    ['全部', ['##.', '#..', '..#'], 'sumi'],
  ] as const)('%sまで塗ったとき', (_, board, expected) => {
    expect(forecastSeal(toBoard(board), SOLUTION, NO_MISS)).toBe(expected);
  });

  it('正しいマスでもまちがいのマスでも、塗った数が同じなら同じ目安になる（正誤を漏らさない）', () => {
    const forecasts = [['##.', '...', '...'], ['#.#', '...', '...'], ['...', '.##', '...']].map((rows) =>
      forecastSeal(toBoard(rows), SOLUTION, NO_MISS),
    );

    expect(forecasts).toEqual(['shu', 'shu', 'shu']);
  });

  it('×は塗った数に入れない', () => {
    expect(forecastSeal(toBoard(['#xx', 'xxx', 'xx.']), SOLUTION, NO_MISS)).toBe('kinshu');
  });

  it('一度でも外していれば、墨になる', () => {
    expect(forecastSeal(toBoard(['...', '...', '...']), SOLUTION, { ...NO_MISS, missCount: 1 })).toBe('sumi');
  });
});

describe('countUntilMitate（見立てが開くまでの残り）', () => {
  /** 塗るべきマスは9つ。25% は 2.25 なので、3マスで開く */
  const NINE = toGrid(['###', '###', '###', '...']);

  it('境目は、塗るべき総マス数の 25%', () => {
    expect(MITATE_OPEN_RATIO).toBe(0.25);
  });

  it.each([
    ['何も塗っていない', ['...', '...', '...', '...'], 3],
    ['2マス塗った（22%）', ['##.', '...', '...', '...'], 1],
    ['3マス塗った（33%）', ['###', '...', '...', '...'], 0],
    ['境目を越えた', ['###', '##.', '...', '...'], 0],
  ] as const)('%sとき', (_, board, expected) => {
    expect(countUntilMitate(toBoard(board), NINE)).toBe(expected);
  });

  it('ちょうど 25% で開く', () => {
    expect(countUntilMitate(toBoard(['#..', '...', '...']), SOLUTION)).toBe(0);
  });

  it('正しいマスでもまちがいのマスでも、同じだけ減る（正誤を漏らさない）', () => {
    const right = countUntilMitate(toBoard(['##.', '...', '...', '...']), NINE);
    const wrong = countUntilMitate(toBoard(['...', '...', '...', '##.']), NINE);

    expect([right, wrong]).toEqual([1, 1]);
  });

  it('×は数えない', () => {
    expect(countUntilMitate(toBoard(['xxx', 'xxx', '...', '...']), NINE)).toBe(3);
  });
});
