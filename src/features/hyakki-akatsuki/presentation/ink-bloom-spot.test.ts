import { BOARD_SIZE } from '../domain/position';
import type { Position } from '../domain/position';
import { chooseLabelSpot } from './gain-label-spot';
import { BLOOM_CELLS, bloomSpotsOf } from './ink-bloom-spot';
import type { BloomSpot } from './ink-bloom-spot';

const EPSILON = 1e-9;

const PLAYERS: ReadonlyArray<Position> = Array.from({ length: BOARD_SIZE ** 2 }, (_, index) => ({
  x: index % BOARD_SIZE,
  y: Math.floor(index / BOARD_SIZE),
}));

const neighborsOf = ({ x, y }: Position): ReadonlyArray<Position> =>
  [
    { x, y: y - 1 },
    { x: x + 1, y },
    { x, y: y + 1 },
    { x: x - 1, y },
  ].filter((cell) => cell.x >= 0 && cell.x < BOARD_SIZE && cell.y >= 0 && cell.y < BOARD_SIZE);

// 童の上下左右の隣から、1体以上を選ぶすべての組
const groupsOf = (player: Position): ReadonlyArray<ReadonlyArray<Position>> =>
  neighborsOf(player)
    .reduce<ReadonlyArray<ReadonlyArray<Position>>>((groups, cell) => [...groups, ...groups.map((group) => [...group, cell])], [[]])
    .filter((group) => group.length > 0);

const overlaps = (a: BloomSpot, b: BloomSpot): boolean =>
  a.left + a.size > b.left + EPSILON &&
  b.left + b.size > a.left + EPSILON &&
  a.top + a.size > b.top + EPSILON &&
  b.top + b.size > a.top + EPSILON;

const ALL_CASES = PLAYERS.flatMap((player) => groupsOf(player).map((yokai) => ({ player, yokai, spots: bloomSpotsOf(player, yokai) })));

describe('大きな墨絵の置き場所', () => {
  it('どのマスで何体を見覚えても、盤面からはみ出さず、童にも、ほかの墨絵にも重ならない', () => {
    const broken = ALL_CASES.filter(({ player, spots }) =>
      spots.some(
        (spot, index) =>
          spot.left < -EPSILON ||
          spot.top < -EPSILON ||
          spot.left + spot.size > BOARD_SIZE + EPSILON ||
          spot.top + spot.size > BOARD_SIZE + EPSILON ||
          overlaps(spot, { left: player.x, top: player.y, size: 1 }) ||
          spots.slice(index + 1).some((other) => overlaps(spot, other))
      )
    );

    expect(broken).toEqual([]);
  });

  it('1体と2体では 2.7 マス四方、3体からは盤面の幅に収まる大きさにする', () => {
    const sizes = [1, 2, 3, 4].map((count) => [
      ...new Set(ALL_CASES.filter(({ yokai }) => yokai.length === count).flatMap(({ spots }) => spots.map(({ size }) => size))),
    ]);

    expect(sizes).toEqual([[BLOOM_CELLS], [BLOOM_CELLS], [BOARD_SIZE / 3], [BOARD_SIZE / 4]]);
  });

  it('得点の札があるときも、盤面と童の外を守る。1体なら、ずらせる限り札に重ねない', () => {
    const cases = PLAYERS.flatMap((player) =>
      neighborsOf(player).map((yokai) => {
        const label = chooseLabelSpot(player, { yokaiCells: [yokai], dangerCells: [] });
        return { player, label, spot: bloomSpotsOf(player, [yokai], label)[0] };
      })
    );
    const isOutside = ({ left, top, size }: BloomSpot): boolean =>
      left < -EPSILON || top < -EPSILON || left + size > BOARD_SIZE + EPSILON || top + size > BOARD_SIZE + EPSILON;
    const onLabel = cases.filter(({ label, spot }) =>
      [0, 1].some((offset) => overlaps(spot, { left: label.column + offset, top: label.row, size: 1 }))
    );

    expect(cases.filter(({ player, spot }) => isOutside(spot) || overlaps(spot, { left: player.x, top: player.y, size: 1 }))).toEqual([]);
    expect(onLabel).toEqual([]);
  });

  it('1体なら、童から見て妖怪のいる側に置く', () => {
    expect(bloomSpotsOf({ x: 3, y: 3 }, [{ x: 4, y: 3 }])[0].left).toBe(4);
    expect(bloomSpotsOf({ x: 3, y: 3 }, [{ x: 3, y: 4 }])[0].top).toBe(4);
  });

  it('盤面の端で入りきらなければ、童の上か下へ回す', () => {
    const [spot] = bloomSpotsOf({ x: 5, y: 3 }, [{ x: 6, y: 3 }]);

    expect(spot.left).toBeCloseTo(BOARD_SIZE - BLOOM_CELLS);
    expect(spot.top).toBeCloseTo(3 - BLOOM_CELLS);
  });

  it('2体なら、渡した順によらず、盤面の左右の順に並べる', () => {
    const player = { x: 3, y: 5 };
    const [right, left] = bloomSpotsOf(player, [{ x: 4, y: 5 }, { x: 2, y: 5 }]);

    expect(left.left).toBeLessThan(right.left);
    expect(left.top).toBe(right.top);
  });
});
