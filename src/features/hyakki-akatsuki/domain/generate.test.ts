import { PATH_SHAPES, generateBoarHour } from './generate';
import { isWalkable } from './boar-hour';
import { BOARD_SIZE } from './position';

const SEEDS = Array.from({ length: 200 }, (_, index) => index + 1);
const BOARDS = SEEDS.map((seed) => generateBoarHour(seed));

describe('generate（シードから亥の刻の盤面を作る）', () => {
  it('同じシードからは、いつも同じ盤面になる', () => {
    const [first, second] = [generateBoarHour(20261225), generateBoarHour(20261225)];

    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it('やり直しの回数を変えると、別の盤面になる', () => {
    const variants = [0, 1, 2, 3, 4].map((attempt) => JSON.stringify(generateBoarHour(1, attempt)));

    expect(new Set(variants).size).toBeGreaterThan(1);
  });

  it('道筋の型は、十字・T字・L字・S字の4つで、どれも出る', () => {
    expect(PATH_SHAPES).toEqual(['cross', 'tee', 'ell', 'ess']);
    expect([...new Set(BOARDS.map((generated) => generated.shape))].sort()).toEqual(['cross', 'ell', 'ess', 'tee']);
  });

  it('道筋は右端（大宮大路）から入り、入れるマスだけを通る', () => {
    expect(BOARDS.every(({ board }) => board.path[0].x === BOARD_SIZE - 1)).toBe(true);
    expect(BOARDS.every(({ board }) => board.path.every((cell) => isWalkable(board, cell)))).toBe(true);
  });

  it('道筋の隣り合うマスは、上下左右に1マスだけ離れている', () => {
    const isConnected = BOARDS.every(({ board }) =>
      board.path.slice(1).every((cell, i) => Math.abs(cell.x - board.path[i].x) + Math.abs(cell.y - board.path[i].y) === 1)
    );

    expect(isConnected).toBe(true);
  });

  it('十字の道筋だけが、自分の通ったマスを1度だけ横切る', () => {
    const crossings = (path: ReadonlyArray<{ x: number; y: number }>): number =>
      path.length - new Set(path.map((cell) => `${cell.x},${cell.y}`)).size;

    expect(BOARDS.every(({ board, shape }) => crossings(board.path) === (shape === 'cross' ? 1 : 0))).toBe(true);
  });

  it('行列は名簿の順（鬼・傘・目・狐）で、先頭は0手目に入り、後ろは1〜3手ずつ遅れて入る', () => {
    const gapsOf = (delays: ReadonlyArray<number>): ReadonlyArray<number> =>
      delays.slice(1).map((delay, i) => delay - delays[i]);

    expect(BOARDS.every(({ board }) => board.members.map((member) => member.yokai).join() === 'oni,kasa,me,kitsune')).toBe(true);
    expect(BOARDS.every(({ board }) => board.members[0].delay === 0)).toBe(true);
    expect(
      BOARDS.every(({ board }) => gapsOf(board.members.map((member) => member.delay)).every((gap) => gap >= 1 && gap <= 3))
    ).toBe(true);
  });

  it('手数は12手、開始位置は中央で、上の1列は塀と門である', () => {
    const { board } = generateBoarHour(1);

    expect(board.turnLimit).toBe(12);
    expect(board.playerStart).toEqual({ x: 3, y: 3 });
    expect(Array.from({ length: BOARD_SIZE }, (_, x) => board.terrainAt({ x, y: 0 }))).toEqual([
      'wall', 'wall', 'wall', 'gate', 'wall', 'wall', 'wall',
    ]);
  });

  it('シードと、やり直しの回数を結果に残す', () => {
    expect(generateBoarHour(77, 2)).toMatchObject({ seed: 77, attempt: 2 });
  });
});
