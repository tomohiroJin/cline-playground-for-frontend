import type { Board, Mark } from './board';
import { findDoneRuns, findNewLines, getColumn, isLineComplete, listCompleteLines } from './line-progress';

/** '#'＝塗り、'x'＝×、'.'＝何も置いていない */
const toLine = (text: string): ReadonlyArray<Mark> =>
  [...text].map((cell) => (cell === '#' ? 'filled' : cell === 'x' ? 'crossed' : 'blank'));

describe('isLineComplete（行・列の塗りが数字と一致したか）', () => {
  it.each([
    ['##.#.', [2, 1], true],
    ['##...', [2, 1], false],
    ['##x#x', [2, 1], true],
    ['.....', [], true],
    ['..#..', [], false],
    ['###..', [2, 1], false],
  ] as const)('%s と数字 %j なら %s', (line, clue, expected) => {
    expect(isLineComplete(clue, toLine(line))).toBe(expected);
  });
});

describe('findDoneRuns（数字の消し込み）', () => {
  it('何も置いていなければ、どの数字も消さない', () => {
    expect(findDoneRuns([2, 1], toLine('.....'))).toEqual([false, false]);
  });

  it('塗りが数字と一致したら、すべての数字を消す', () => {
    expect(findDoneRuns([2, 1], toLine('.##.#'))).toEqual([true, true]);
  });

  it('左端から始まる連なりが数字と同じ長さなら、その数字を消す', () => {
    expect(findDoneRuns([2, 1], toLine('##...'))).toEqual([true, false]);
  });

  it('右端で終わる連なりが数字と同じ長さなら、その数字を消す', () => {
    expect(findDoneRuns([2, 1], toLine('....#'))).toEqual([false, true]);
  });

  it('×のすぐ後から始まる連なりも、端から続いていれば消す', () => {
    expect(findDoneRuns([1, 2, 1], toLine('x#.##...'))).toEqual([true, true, false]);
  });

  it('端からの連なりが数字より短ければ、そこで止める', () => {
    expect(findDoneRuns([3, 1], toLine('##....'))).toEqual([false, false]);
  });

  it('端とのあいだに何も置いていないマスがある連なりは、どの数字か決まらないので消さない', () => {
    expect(findDoneRuns([2, 2], toLine('.##....'))).toEqual([false, false]);
  });

  it('左からと右からの両方を合わせる', () => {
    expect(findDoneRuns([1, 3, 2], toLine('#.......##'))).toEqual([true, false, true]);
  });

  it('数字より連なりが多いとき（置きまちがい）は、数字の本数を超えて消さない', () => {
    expect(findDoneRuns([1], toLine('#.#.#'))).toEqual([true]);
  });

  it('塗るマスの無い行は、消す数字が無い', () => {
    expect(findDoneRuns([], toLine('...'))).toEqual([]);
  });
});

describe('getColumn', () => {
  it('盤面から1列を取り出す', () => {
    expect(getColumn([toLine('#.'), toLine('x.'), toLine('..')], 0)).toEqual(['filled', 'crossed', 'blank']);
  });
});

describe('listCompleteLines（そろった行・列）', () => {
  const CLUES = { rows: [[2], [], [1]], cols: [[1], [1, 1]] };

  it('塗りが数字と一致した行・列を挙げる。数字が 0 の行は、塗っていなければそろっている', () => {
    const board: Board = [
      ['filled', 'filled'],
      ['blank', 'crossed'],
      ['blank', 'blank'],
    ];

    expect(listCompleteLines(CLUES, board)).toEqual([
      { axis: 'row', index: 0 },
      { axis: 'row', index: 1 },
      { axis: 'col', index: 0 },
    ]);
  });

  it('前の盤には無かった分だけを選べる', () => {
    const before = [{ axis: 'row', index: 1 }] as const;

    expect(findNewLines(before, [{ axis: 'row', index: 1 }, { axis: 'col', index: 1 }])).toEqual([{ axis: 'col', index: 1 }]);
  });
});
