import { PATH_SHAPES, generateBoarHour, generateHour } from './generate';
import { isWalkable } from './hour-board';
import type { HourBoard } from './hour-board';
import { BOARD_SIZE } from './position';
import type { Position } from './position';
import type { HourId } from './rules';
import type { YokaiId } from './yokai';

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

describe('generate（子・丑・寅の刻）', () => {
  const SEEDS_50 = Array.from({ length: 50 }, (_, index) => index + 1);
  const boardsOf = (hour: HourId): ReadonlyArray<HourBoard> => SEEDS_50.map((seed) => generateHour(seed, hour).board);
  const isAdjacent = (a: Position, b: Position): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
  const keyOf = (position: Position): string => `${position.x},${position.y}`;

  it('亥の刻は generateBoarHour と同じ盤面になる', () => {
    expect(JSON.stringify(generateHour(20261225, 'boar'))).toBe(JSON.stringify(generateBoarHour(20261225)));
  });

  it('同じシードでも、刻が違えば別の盤面になる', () => {
    expect(JSON.stringify(generateHour(1, 'rat').board.path)).not.toBe(JSON.stringify(generateHour(1, 'ox').board.path));
  });

  it.each(['rat', 'ox', 'tiger'] as const)('%s の刻: 同じシードからは、いつも同じ盤面になる', (hour) => {
    expect(JSON.stringify(generateHour(7, hour))).toBe(JSON.stringify(generateHour(7, hour)));
  });

  it.each(['rat', 'ox', 'tiger'] as const)('%s の刻: 道筋は右端から入り、盤面の中を上下左右に1マスずつ進む', (hour) => {
    const broken = boardsOf(hour).filter(
      ({ path }) =>
        path[0].x !== BOARD_SIZE - 1 ||
        path.some((cell) => cell.x < 0 || cell.x >= BOARD_SIZE || cell.y < 0 || cell.y >= BOARD_SIZE) ||
        path.slice(1).some((cell, index) => !isAdjacent(cell, path[index]))
    );

    expect(broken).toEqual([]);
  });

  it('子の刻: 行列は 鬼・傘・輪・目・狐 の5体で、1〜2手ずつ遅れて入る', () => {
    const boards = boardsOf('rat');
    const gaps = boards.flatMap(({ members }) => members.slice(1).map((member, index) => member.delay - members[index].delay));

    expect(boards.every(({ members }) => members.map(({ yokai }) => yokai).join() === 'oni,kasa,wa,me,kitsune')).toBe(true);
    expect([...new Set(gaps)].sort()).toEqual([1, 2]);
  });

  it('子の刻: 鬼火の周回路は、盤面の中の四角を1周する（隣り合うマスが続き、最後は最初の隣へ戻る）', () => {
    const loops = boardsOf('rat').map(({ tsuji }) => (tsuji?.kind === 'hi' ? tsuji : undefined));
    const broken = loops.filter(
      (hi) =>
        hi === undefined ||
        hi.loop.length < 8 ||
        hi.offset < 0 ||
        hi.offset >= hi.loop.length ||
        new Set(hi.loop.map(keyOf)).size !== hi.loop.length ||
        hi.loop.some((cell) => cell.x < 0 || cell.x >= BOARD_SIZE || cell.y < 0 || cell.y >= BOARD_SIZE) ||
        hi.loop.some((cell, index) => !isAdjacent(cell, hi.loop[(index + 1) % hi.loop.length]))
    );

    expect(broken).toEqual([]);
  });

  it('丑の刻: 行列は 鬼・傘・輪・目・首・狐 の6体で、辻に送り狼がいる', () => {
    const boards = boardsOf('ox');

    expect(boards.every(({ members }) => members.map(({ yokai }) => yokai).join() === 'oni,kasa,wa,me,kubi,kitsune')).toBe(true);
    expect(boards.every(({ tsuji }) => tsuji?.kind === 'okami')).toBe(true);
  });

  it('丑の刻: 川は開始位置の列を除く縦1列で、橋は1マスだけ。行列の道筋は川の上も通る', () => {
    const boards = boardsOf('ox');
    const columns = boards.map((board) =>
      Array.from({ length: BOARD_SIZE }, (_, x) => x).filter((x) => board.terrainAt({ x, y: 0 }) === 'river' || board.terrainAt({ x, y: 0 }) === 'bridge')
    );
    const bridgeCounts = boards.map(
      (board) =>
        Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({ x: index % BOARD_SIZE, y: Math.floor(index / BOARD_SIZE) })).filter(
          (cell) => board.terrainAt(cell) === 'bridge'
        ).length
    );

    expect(columns.every((found) => found.length === 1 && found[0] !== 3)).toBe(true);
    expect([...new Set(columns.flat())].sort()).toEqual([1, 2, 4, 5]);
    expect(bridgeCounts.every((count) => count === 1)).toBe(true);
    expect(boards.every((board) => isWalkable(board, board.playerStart))).toBe(true);
    expect(boards.some((board) => board.path.some((cell) => board.terrainAt(cell) === 'river'))).toBe(true);
  });

  it('寅の刻: 行列は7体で、琵・猫・鵺が必ず出て、鵺が最後尾。残りの4体は前の刻までの6体から選ぶ', () => {
    const rosters = boardsOf('tiger').map(({ members }) => members.map(({ yokai }) => yokai));
    const order = ['oni', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'nue'];

    expect(rosters.every((roster) => roster.length === 7 && new Set(roster).size === 7)).toBe(true);
    expect(rosters.every((roster) => ['biwa', 'neko', 'nue'].every((yokai) => roster.includes(yokai as YokaiId)))).toBe(true);
    expect(rosters.every((roster) => roster[roster.length - 1] === 'nue')).toBe(true);
    expect(rosters.every((roster) => roster.every((yokai, index) => index === 0 || order.indexOf(yokai) > order.indexOf(roster[index - 1])))).toBe(true);
    // 選ばれない2体は、シードによって変わる
    expect(new Set(rosters.map((roster) => roster.join())).size).toBeGreaterThan(5);
  });

  it('寅の刻: 天狗と4本の松は、道筋と開始位置を避けた、別々のマスにある', () => {
    const broken = boardsOf('tiger').filter((board) => {
      const cells = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({ x: index % BOARD_SIZE, y: Math.floor(index / BOARD_SIZE) }));
      const pines = cells.filter((cell) => board.terrainAt(cell) === 'pine');
      const tengu = board.tsuji?.kind === 'ten' ? board.tsuji.position : undefined;
      const taken = [...board.path, board.playerStart].map(keyOf);
      return (
        tengu === undefined ||
        pines.length !== 4 ||
        [tengu, ...pines].some((cell) => taken.includes(keyOf(cell))) ||
        pines.some((pine) => keyOf(pine) === keyOf(tengu))
      );
    });

    expect(broken).toEqual([]);
  });
});
