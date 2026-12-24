import { distance } from '../../../../shared/utils/math-utils';

// ==================== MAZE SERVICE ====================
export const mazeService = {
  // 再帰的彫刻アルゴリズムで迷路生成
  create(size: number) {
    const maze = Array.from({ length: size }, () => Array(size).fill(1));
    const carve = (x: number, y: number) => {
      maze[y][x] = 0;
      [
        [0, -2],
        [2, 0],
        [0, 2],
        [-2, 0],
      ]
        .sort(() => Math.random() - 0.5)
        .forEach(([dx, dy]) => {
          const nx = x + dx,
            ny = y + dy;
          if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && maze[ny][nx] === 1) {
            maze[y + dy / 2][x + dx / 2] = 0;
            carve(nx, ny);
          }
        });
    };
    carve(1, 1);
    return maze;
  },

  /**
   * 迷路を factor 倍に均一拡大する（通路の複数セル幅化）。
   * 各セルを factor×factor のブロックに置き換えるだけなので、
   * トポロジー（連結性）と BFS・衝突・描画の互換性が保たれる
   */
  expand(maze: number[][], factor: number): number[][] {
    const size = maze.length;
    return Array.from({ length: size * factor }, (_, y) =>
      Array.from({ length: maze[0].length * factor }, (_, x) =>
        maze[Math.floor(y / factor)][Math.floor(x / factor)]
      )
    );
  },

  // Prim法による迷路生成（より広い通路が特徴）
  createPrim(size: number) {
    const maze = Array.from({ length: size }, () => Array(size).fill(1));
    const walls: [number, number, number, number][] = [];

    const addWalls = (x: number, y: number) => {
      const dirs: [number, number][] = [[0, -2], [2, 0], [0, 2], [-2, 0]];
      for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && maze[ny][nx] === 1) {
          walls.push([x, y, nx, ny]);
        }
      }
    };

    maze[1][1] = 0;
    addWalls(1, 1);

    while (walls.length > 0) {
      const idx = Math.floor(Math.random() * walls.length);
      const [fx, fy, tx, ty] = walls[idx];
      walls.splice(idx, 1);

      if (maze[ty][tx] === 1) {
        maze[ty][tx] = 0;
        maze[fy + (ty - fy) / 2][fx + (tx - fx) / 2] = 0;
        addWalls(tx, ty);
      }
    }

    return maze;
  },

  // 空きセルを列挙してシャッフルして返す。
  // randomFn を注入すると再現性のあるシャッフルになる（テレポート先選定などの DI 契約用）。
  getEmptyCells(maze: number[][], randomFn: () => number = Math.random) {
    const cells = [];
    for (let y = 1; y < maze.length - 1; y++)
      for (let x = 1; x < maze[0].length - 1; x++) if (maze[y][x] === 0) cells.push({ x, y });
    return cells.sort(() => randomFn() - 0.5);
  },

  isWalkable(maze: number[][], x: number, y: number) {
    const my = Math.floor(y),
      mx = Math.floor(x);
    return maze[my]?.[mx] === 0;
  },

  hasLineOfSight(maze: number[][], x1: number, y1: number, x2: number, y2: number) {
    const d = distance(x1, y1, x2, y2);
    const steps = Math.ceil(d * 10);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!this.isWalkable(maze, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
    }
    return true;
  },
};
