import * as models from './models';

const LEAF_SIDES = [-1, 1] as const;
const CREATED = [
  ...Object.entries(models)
    .filter(([name]) => !/^createDoor(Wood|Iron)$/.test(name))
    .map(([name, create]) => [name, (create as (seed?: number) => ReturnType<typeof models.createKey>)()] as const),
  ...LEAF_SIDES.flatMap(side => [
    [`createDoorWood ${side}`, models.createDoorWood(side)] as const,
    [`createDoorIron ${side}`, models.createDoorIron(side)] as const,
  ]),
];

describe('物の形', () => {
  test.each(CREATED)('%s は、頂点・法線・UV の数がそろい、壊れた値が無い', (_name, geometry) => {
    const { position, normal, uv } = geometry.attributes;
    expect(position.count).toBeGreaterThan(0);
    expect([normal.count, uv.count]).toEqual([position.count, position.count]);
    expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
    expect(Array.from(normal.array).every(Number.isFinite)).toBe(true);
  });

  test('扉の左右は、閉じたときに隙間なく重ならずに合わさる', () => {
    const [left, right] = LEAF_SIDES.map(side => {
      const wood = models.createDoorWood(side);
      wood.computeBoundingBox();
      return wood.boundingBox!;
    });
    // 蝶番は左が x=-0.66、右が x=0.66
    expect(left.max.x - 0.66).toBeCloseTo(0);
    expect(right.min.x + 0.66).toBeCloseTo(0);
  });
});
