import { computeClues } from './clues';
import type { Clues } from './clues';
import { solveLine, solvePuzzle } from './solver';
import type { CellState } from './solver';

const SYMBOLS: Readonly<Record<string, CellState>> = { '?': 'unknown', '#': 'filled', '.': 'empty' };

const toLine = (text: string): ReadonlyArray<CellState> => [...text].map((symbol) => SYMBOLS[symbol] ?? 'unknown');

const toText = (line: ReadonlyArray<CellState> | undefined): string =>
  line === undefined ? '矛盾' : line.map((state) => ({ unknown: '?', filled: '#', empty: '.' })[state]).join('');

const toClues = (rows: ReadonlyArray<string>): Clues =>
  computeClues(rows.map((row) => [...row].map((cell) => cell === '#')));

describe('solveLine（1行の推論）', () => {
  it.each([
    ['数字が行の長さと同じなら、すべて塗ると確定する', [5], '?????', '#####'],
    ['数字が無ければ、すべて空と確定する', [], '???', '...'],
    ['どの置き方でも重なるマスだけを塗ると確定する', [3], '?????', '??#??'],
    ['置き方が1通りなら、すき間も空と確定する', [1, 1], '???', '#.#'],
    ['複数の数字でも、重なるマスを確定する', [1, 2], '?????', '???#?'],
    ['端の塗りから、連なりの長さと残りの空を確定する', [2], '#????', '##...'],
    ['空と分かっているマスを避けて置く', [1], '.?', '.#'],
    ['届かないマスを空と確定する', [2], '??#???', '.?#?..'],
    ['数字の数だけ塗り終えていれば、残りを空と確定する', [1, 1], '#??#?', '#..#.'],
    ['手がかりが足りなければ、未確定のまま返す', [1], '???', '???'],
  ])('%s', (_, clue, line, expected) => {
    expect(toText(solveLine(clue, toLine(line)))).toBe(expected);
  });

  it.each([
    ['塗りが数字より長い', [1], '##?'],
    ['置く場所が無い', [2], '#.?.'],
    ['塗りが数字の個数より多い', [1], '#.#'],
    ['数字が無いのに塗ってある', [], '?#'],
  ])('確定済みの印と数字が両立しない（%s）ときは矛盾を返す', (_, clue, line) => {
    expect(toText(solveLine(clue, toLine(line)))).toBe('矛盾');
  });
});

describe('solveLine を総当たりと突き合わせる（長さ5のすべての行）', () => {
  const LENGTH = 5;
  const PATTERNS = Array.from({ length: 2 ** LENGTH }, (_, bits) =>
    Array.from({ length: LENGTH }, (_unused, index) => ((bits >> index) & 1) === 1),
  );
  const PARTIAL_LINES = Array.from({ length: 3 ** LENGTH }, (_, code) =>
    Array.from({ length: LENGTH }, (_unused, index): CellState => {
      const digit = Math.floor(code / 3 ** index) % 3;
      return digit === 0 ? 'unknown' : digit === 1 ? 'filled' : 'empty';
    }),
  );

  /** 総当たりの答え。印と両立する塗り方をすべて集め、全部で一致するマスだけを確定する */
  const solveByBruteForce = (clue: ReadonlyArray<number>, line: ReadonlyArray<CellState>): string => {
    const candidates = PATTERNS.filter(
      (pattern) =>
        computeClues([pattern]).rows[0]?.join(',') === clue.join(',') &&
        pattern.every((filled, index) => line[index] === 'unknown' || (line[index] === 'filled') === filled),
    );
    if (candidates.length === 0) return '矛盾';
    return line
      .map((_, index) => {
        const filledCount = candidates.filter((pattern) => pattern[index] === true).length;
        return filledCount === candidates.length ? '#' : filledCount === 0 ? '.' : '?';
      })
      .join('');
  };

  const CLUES = [...new Set(PATTERNS.map((pattern) => (computeClues([pattern]).rows[0] ?? []).join(',')))].map(
    (key) => (key === '' ? [] : key.split(',').map(Number)),
  );

  it.each(CLUES.map((clue) => [`[${clue.join(',')}]`, clue] as const))(
    '数字 %s は、どの確定済みの印に対しても総当たりと同じ結果になる',
    (_, clue) => {
      const mismatches = PARTIAL_LINES.filter(
        (line) => toText(solveLine(clue, line)) !== solveByBruteForce(clue, line),
      ).map(toText);

      expect(mismatches).toEqual([]);
    },
  );
});

describe('solvePuzzle（全体の推論）', () => {
  it('推論だけで解ける問題は、すべてのマスを確定して solved を返す', () => {
    const rows = ['..#..', '.###.', '#####', '..#..', '.##..'];

    const result = solvePuzzle(toClues(rows));

    expect([result.status, result.cells.map(toText)]).toEqual(['solved', rows]);
  });

  it('1回の掃引で解ける問題の掃引回数は 1 になる', () => {
    expect(solvePuzzle(toClues(['###', '###'])).sweeps).toBe(1);
  });

  it('前の掃引の結果を使わないと進まない問題は、進んだ掃引の数だけ掃引回数が増える', () => {
    const result = solvePuzzle(toClues(['..##', '##..', '#...', '....']));

    expect([result.status, result.sweeps]).toEqual(['solved', 3]);
  });

  it('最初の掃引で確定したマスの数を返す', () => {
    expect(solvePuzzle(toClues(['###', '###'])).determinedInFirstSweep).toBe(6);
  });

  it('解が複数ある問題は、未確定のマスを残して stuck を返す', () => {
    const result = solvePuzzle(toClues(['#.', '.#']));

    expect([result.status, result.cells.map(toText)]).toEqual(['stuck', ['??', '??']]);
  });

  it('進まなかった掃引は掃引回数に数えない', () => {
    expect(solvePuzzle(toClues(['#.', '.#'])).sweeps).toBe(0);
  });

  it('行と列の数字が両立しない問題は contradiction を返す', () => {
    const clues: Clues = { rows: [[2], [2]], cols: [[2], []] };

    expect(solvePuzzle(clues).status).toBe('contradiction');
  });
});
