import type { Board, Mark } from './board';
import type { Clues } from './clues';
import { findContradictions } from './contradictions';

const SYMBOLS: Readonly<Record<string, Mark>> = { '#': 'filled', x: 'crossed', '.': 'blank' };

const toBoard = (rows: ReadonlyArray<string>): Board =>
  rows.map((row) => [...row].map((symbol) => SYMBOLS[symbol] ?? 'blank'));

/** 答えは ['##.', '..#', '#.#'] */
const CLUES: Clues = { rows: [[2], [1], [1, 1]], cols: [[1, 1], [1], [2]] };

describe('findContradictions（矛盾を見る）', () => {
  it('何も置いていない盤面には矛盾が無い', () => {
    expect(findContradictions(toBoard(['...', '...', '...']), CLUES)).toEqual({ rows: [], cols: [] });
  });

  it('数字と両立する途中の盤面には矛盾が無い', () => {
    expect(findContradictions(toBoard(['#..', '.x.', '...']), CLUES)).toEqual({ rows: [], cols: [] });
  });

  it('塗りが数字より多い行を示す', () => {
    expect(findContradictions(toBoard(['...', '#.#', '...']), CLUES).rows).toEqual([1]);
  });

  it('塗りが数字より長い列を示す', () => {
    expect(findContradictions(toBoard(['.#.', '.#.', '...']), CLUES).cols).toEqual([1]);
  });

  it('×で塗る場所が足りなくなった行を示す', () => {
    expect(findContradictions(toBoard(['.x.', '...', '...']), CLUES).rows).toEqual([0]);
  });

  it('答えと違っていても、数字と両立する印は矛盾として示さない', () => {
    // 1行目の答えは左2マスだが、右2マスに置いても行・列の数字とは両立する
    expect(findContradictions(toBoard(['.##', '...', '...']), CLUES)).toEqual({ rows: [], cols: [] });
  });
});
