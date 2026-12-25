import { createEmptyBoard, isSolved, placeMark } from './board';
import type { Board, Mark } from './board';
import type { Clues } from './clues';

const CLUES: Clues = { rows: [[2], [1]], cols: [[2], [1]] };

const SYMBOLS: Readonly<Record<string, Mark>> = { '#': 'filled', x: 'crossed', '.': 'blank' };

const toBoard = (rows: ReadonlyArray<string>): Board =>
  rows.map((row) => [...row].map((symbol) => SYMBOLS[symbol] ?? 'blank'));

describe('createEmptyBoard', () => {
  it('数字の本数と同じ大きさの、何も置いていない盤面を作る', () => {
    expect(createEmptyBoard(CLUES)).toEqual(toBoard(['..', '..']));
  });
});

describe('placeMark', () => {
  it('何も無いマスに塗りを置く', () => {
    expect(placeMark(toBoard(['..', '..']), 1, 0, 'filled')).toEqual(toBoard(['..', '#.']));
  });

  it('何も無いマスに×を置く', () => {
    expect(placeMark(toBoard(['..', '..']), 0, 1, 'crossed')).toEqual(toBoard(['.x', '..']));
  });

  it('同じ印をもう一度置くと、何も無いマスに戻す', () => {
    expect(placeMark(toBoard(['..', '#.']), 1, 0, 'filled')).toEqual(toBoard(['..', '..']));
  });

  it('×のマスに塗りを置くと、塗りに替える', () => {
    expect(placeMark(toBoard(['x.', '..']), 0, 0, 'filled')).toEqual(toBoard(['#.', '..']));
  });

  it('塗ったマスに×を置くと、×に替える', () => {
    expect(placeMark(toBoard(['#.', '..']), 0, 0, 'crossed')).toEqual(toBoard(['x.', '..']));
  });

  it('元の盤面を書き換えない', () => {
    const original = toBoard(['..', '..']);

    placeMark(original, 0, 0, 'filled');

    expect(original).toEqual(toBoard(['..', '..']));
  });

  it('盤面の外のマスを選んでも盤面は変わらない', () => {
    expect(placeMark(toBoard(['..', '..']), 2, 0, 'filled')).toEqual(toBoard(['..', '..']));
  });
});

describe('isSolved（完成判定）', () => {
  it.each([
    ['何も置いていない盤面は完成ではない', ['..', '..'], false],
    ['すべての行と列の塗りが数字と一致すると完成になる', ['##', '#.'], true],
    ['×は塗りに数えないので、×を置いていても完成になる', ['##', '#x'], true],
    ['行は一致しても列が一致しなければ完成ではない', ['##', '.#'], false],
    ['余分に塗ったマスがあれば完成ではない', ['##', '##'], false],
  ])('%s', (_, rows, expected) => {
    expect(isSolved(toBoard(rows), CLUES)).toBe(expected);
  });
});
