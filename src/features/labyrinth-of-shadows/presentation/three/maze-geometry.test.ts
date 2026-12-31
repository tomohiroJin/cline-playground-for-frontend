import { buildCeilingGeometry, buildFloorGeometry, buildWallGeometry, CEILING_HEIGHT } from './maze-geometry';

const ROOM = [
  [1, 1, 1, 1],
  [1, 0, 0, 1],
  [1, 1, 1, 1],
];
const HALL = { x: 1, y: 1, size: 1 };

/** n 番目の頂点の x・y・z */
const points = (positions: Float32Array) =>
  Array.from({ length: positions.length / 3 }, (_, i) => Array.from(positions.slice(i * 3, i * 3 + 3)));

describe('迷宮の形', () => {
  test('壁は、通路に面した面だけを作る', () => {
    // 1×2 の部屋を囲む面は6枚
    expect(buildWallGeometry(ROOM).faceCount).toBe(6);
  });

  test('像のセルは壁として描かない', () => {
    const withProp = [[1, 1, 1, 1], [1, 0, 2, 1], [1, 1, 1, 1]];
    expect(buildWallGeometry(withProp).faceCount).toBe(6);
  });

  test('壁の面は、通路の側を向く', () => {
    const { positions, normals } = buildWallGeometry(ROOM);
    const outward = points(positions).filter(([x, , z], i) => {
      const [nx, , nz] = points(normals)[i];
      // 面から法線の向きに少し進むと、部屋の中（x 1〜3、z 1〜2）に入る
      const [px, pz] = [x + nx * 0.1, z + nz * 0.1];
      return px < 0.99 || px > 3.01 || pz < 0.99 || pz > 2.01;
    });
    expect(outward).toEqual([]);
  });

  test('広間に面した壁だけ、天井まで高く伸びる', () => {
    const tops = (hall?: typeof HALL) => Math.max(...points(buildWallGeometry(ROOM, hall).positions).map(p => p[1]));
    expect(tops()).toBe(CEILING_HEIGHT.corridor);
    expect(tops(HALL)).toBe(CEILING_HEIGHT.hall);
  });

  test('壁際の床と、壁の下の端は、部屋の中ほどより暗い', () => {
    const wide = [Array(7).fill(1), ...Array.from({ length: 5 }, () => [1, 0, 0, 0, 0, 0, 1]), Array(7).fill(1)];
    const floor = buildFloorGeometry(wide);
    const shadeAt = (x: number, z: number) => {
      const i = points(floor.positions).findIndex(p => p[0] === x && p[2] === z);
      return floor.colors[i * 3];
    };
    expect(shadeAt(1, 3.5)).toBeLessThan(shadeAt(3.5, 3.5) * 0.7);

    const wall = buildWallGeometry(ROOM);
    const shades = (y: number) => points(wall.positions).flatMap((p, i) => (p[1] === y ? [wall.colors[i * 3]] : []));
    expect(Math.max(...shades(0))).toBeLessThan(Math.max(...wall.colors));
  });

  test('天井は通路の上だけに張り、広間の上は高くする', () => {
    const ys = points(buildCeilingGeometry(ROOM, HALL).positions).map(p => p[1]);
    expect(new Set(ys)).toEqual(new Set([CEILING_HEIGHT.corridor, CEILING_HEIGHT.hall]));
  });
});

describe('面の向き', () => {
  const MAZE = [[1, 1, 1, 1], [1, 0, 0, 1], [1, 0, 1, 1], [1, 1, 1, 1]];

  test.each([
    ['壁', buildWallGeometry(MAZE)], ['床', buildFloorGeometry(MAZE)], ['天井', buildCeilingGeometry(MAZE)],
  ])('%sの三角形は、頂点の並びも法線の側を表にしている（裏返しだと、手前の面が消えて向こうが透ける）', (_name, s) => {
    const at = (a: ArrayLike<number>, i: number) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
    const flipped = Array.from({ length: s.indices.length / 3 }, (_, t) => {
      const [a, b, c] = [0, 1, 2].map(k => at(s.positions, s.indices[t * 3 + k]));
      const [u, v] = [b.map((n, i) => n - a[i]), c.map((n, i) => n - a[i])];
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      return cross.reduce((sum, n, i) => sum + n * at(s.normals, s.indices[t * 3])[i], 0);
    }).filter(dot => dot <= 0);
    expect(flipped).toEqual([]);
  });
});
