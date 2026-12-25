import type { Board, Mark } from './board';
import { beginStroke, extendStroke } from './stroke';
import type { Stroke } from './stroke';

const SYMBOLS: Readonly<Record<string, Mark>> = { '#': 'filled', x: 'crossed', '.': 'blank' };
const TEXT_OF_MARK: Readonly<Record<Mark, string>> = { filled: '#', crossed: 'x', blank: '.' };

const toBoard = (rows: ReadonlyArray<string>): Board =>
  rows.map((row) => [...row].map((symbol) => SYMBOLS[symbol] ?? 'blank'));

const toText = (stroke: Stroke): ReadonlyArray<string> =>
  stroke.board.map((cells) => cells.map((mark) => TEXT_OF_MARK[mark]).join(''));

const EMPTY = ['....', '....', '....'];

/** 始点から、マスを順にたどった一筆 */
const drag = (rows: ReadonlyArray<string>, tool: 'filled' | 'crossed', path: ReadonlyArray<readonly [number, number]>) => {
  const [[startRow, startCol] = [0, 0], ...rest] = path;
  return rest.reduce(
    (stroke, [row, col]) => extendStroke(stroke, row, col),
    beginStroke(toBoard(rows), startRow, startCol, tool),
  );
};

describe('beginStroke（一筆の最初の1マス）', () => {
  it('何も無いマスから始めると、道具の印を置く', () => {
    expect(toText(drag(EMPTY, 'filled', [[1, 1]]))).toEqual(['....', '.#..', '....']);
  });

  it('道具と同じ印のマスから始めると、消す', () => {
    expect(toText(drag(['....', '.#..', '....'], 'filled', [[1, 1]]))).toEqual(EMPTY);
  });

  it('別の印のマスから始めると、道具の印に置き替える', () => {
    expect(toText(drag(['....', '.x..', '....'], 'filled', [[1, 1]]))).toEqual(['....', '.#..', '....']);
  });
});

describe('extendStroke（なぞり）', () => {
  it('横へなぞると、始点からいまのマスまでの行に印を置く', () => {
    expect(toText(drag(EMPTY, 'filled', [[1, 0], [1, 1], [1, 2]]))).toEqual(['....', '###.', '....']);
  });

  it('縦へなぞると、始点からいまのマスまでの列に印を置く', () => {
    expect(toText(drag(EMPTY, 'crossed', [[0, 2], [1, 2], [2, 2]]))).toEqual(['..x.', '..x.', '..x.']);
  });

  it('2マス目に動いた方向で行に固定し、そのあと上下にずれても同じ行に置く', () => {
    expect(toText(drag(EMPTY, 'filled', [[1, 0], [1, 1], [2, 3]]))).toEqual(['....', '####', '....']);
  });

  it('2マス目に動いた方向で列に固定し、そのあと左右にずれても同じ列に置く', () => {
    expect(toText(drag(EMPTY, 'filled', [[0, 1], [1, 1], [2, 3]]))).toEqual(['.#..', '.#..', '.#..']);
  });

  it('速く動かしてマスを飛ばしても、間のマスに印を置く', () => {
    expect(toText(drag(EMPTY, 'filled', [[0, 0], [0, 3]]))).toEqual(['####', '....', '....']);
  });

  it('引き返すと、通り過ぎた先のマスは元に戻る', () => {
    expect(toText(drag(EMPTY, 'filled', [[1, 0], [1, 3], [1, 1]]))).toEqual(['....', '##..', '....']);
  });

  it('塗る一筆は、途中にある×を塗りに替えない', () => {
    expect(toText(drag(['.x..', '....', '....'], 'filled', [[0, 0], [0, 2]]))).toEqual(['#x#.', '....', '....']);
  });

  it('×の一筆は、途中にある塗りを×に替えない', () => {
    expect(toText(drag(['.#..', '....', '....'], 'crossed', [[0, 0], [0, 2]]))).toEqual(['x#x.', '....', '....']);
  });

  it('消す一筆は、道具と同じ印だけを消す', () => {
    expect(toText(drag(['##x#', '....', '....'], 'filled', [[0, 0], [0, 3]]))).toEqual(['..x.', '....', '....']);
  });

  it('消す一筆は、何も無いマスに印を置かない', () => {
    expect(toText(drag(['#.#.', '....', '....'], 'filled', [[0, 0], [0, 3]]))).toEqual(EMPTY);
  });

  it('盤面の外へ出ても、盤面の端までで止まる', () => {
    expect(toText(drag(EMPTY, 'filled', [[1, 2], [1, 3], [1, 9]]))).toEqual(['....', '..##', '....']);
  });

  it('一筆を始める前の盤面を書き換えない', () => {
    const board = toBoard(EMPTY);

    extendStroke(beginStroke(board, 0, 0, 'filled'), 0, 3);

    expect(board).toEqual(toBoard(EMPTY));
  });
});
