import { createSeededRandom } from '../../../../tests/seeded-random';
import { gameStateFactory } from '../../application/entity-factory';
import { planDecor } from './decor-layout';

const createGame = (seed: number) => {
  jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));
  return gameStateFactory.create('NORMAL');
};
const seeds = Array.from({ length: 20 }, (_, i) => i + 1);

describe('飾りの配置', () => {
  afterEach(() => jest.restoreAllMocks());

  test('同じ迷宮なら、いつも同じ配置になる', () => {
    const g = createGame(3);
    expect(planDecor(g)).toEqual(planDecor(g));
  });

  test('松明は壁に付き、互いに離れている', () => {
    seeds.forEach(seed => {
      const g = createGame(seed);
      const { torches } = planDecor(g);
      expect(torches.length).toBeGreaterThan(3);
      torches.forEach((t, i) => {
        expect(g.maze[Math.floor(t.z - t.nz * 0.5)][Math.floor(t.x - t.nx * 0.5)]).toBe(1);
        torches.slice(i + 1).forEach(o => expect(Math.hypot(o.x - t.x, o.z - t.z)).toBeGreaterThan(4));
      });
    });
  });

  test('隅石は、通路へ出っ張った角にだけ付き、壁の側を向く', () => {
    const maze = ['11111', '10001', '10101', '10001', '11111'].map(row => [...row].map(Number));
    const { corners } = planDecor({ ...createGame(1), maze, hall: undefined, items: [], hideSpots: [], notes: [] });
    expect(corners).toHaveLength(4);
    expect(corners).toContainEqual({ x: 2, z: 2, wx: 1, wz: 1 });
    expect(corners).toContainEqual({ x: 3, z: 3, wx: -1, wz: -1 });
  });

  test('床に置く物は、通り道の真ん中をふさがず、鍵などの場所とも重ならない', () => {
    seeds.forEach(seed => {
      const g = createGame(seed);
      const taken = [...g.items, ...g.hideSpots, g.exit].map(p => `${Math.floor(p.x)},${Math.floor(p.y)}`);
      planDecor(g).rubble.forEach(r => {
        expect(taken).not.toContain(`${Math.floor(r.x)},${Math.floor(r.z)}`);
        // 壁から 0.35 セルより内側へは出ない（通路は2セル幅）
        const gaps = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) =>
          g.maze[Math.floor(r.z + dz * 0.35)][Math.floor(r.x + dx * 0.35)]);
        expect(gaps).toContain(1);
      });
    });
  });
});
