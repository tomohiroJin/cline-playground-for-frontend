import { COURSE_SECTIONS, getCourseSection } from './course-sections';
import { collisionDomain } from './services/collision-service';

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe('コースの区間', () => {
  const dangerRates = COURSE_SECTIONS.map(({ obstacles }) =>
    sum(obstacles.map(({ value, weight }) => (value && collisionDomain.isDangerous(value) ? weight : 0)))
  );

  it('どの配分も、合計が 100 であること', () => {
    for (const { obstacles, rampTypes } of COURSE_SECTIONS) {
      expect(sum(obstacles.map(({ weight }) => weight))).toBe(100);
      expect(sum(rampTypes.map(({ weight }) => weight))).toBe(100);
    }
  });

  it('進むほど、危険物の割合と2つ並ぶ確率が上がること', () => {
    expect(dangerRates).toEqual([81, 83, 86]);
    expect(COURSE_SECTIONS.map(({ doubleRate }) => doubleRate)).toEqual([0.25, 0.37, 0.41]);
  });

  it('危険物の割合の平均は、区間分けの前の実際の割合（約83%）と変わらないこと', () => {
    // 前の抽選は候補ごとに乱数を引き直していたので、実際の割合は式から求まる
    const before = 1 - (1 - 0.1) * (1 - 0.18) * (1 - 0.28) * (1 - 0.4) * (1 - 0.48);
    expect(Math.abs(sum(dangerRates) / dangerRates.length / 100 - before)).toBeLessThan(0.01);
  });

  it.each([
    [0, 'ZONE 1'],
    [32, 'ZONE 1'],
    [33, 'ZONE 2'],
    [65, 'ZONE 2'],
    [66, 'FINAL ZONE'],
    [99, 'FINAL ZONE'],
    [100, 'FINAL ZONE'],
  ])('100本のうち %s 番の坂は %s であること', (index, name) => {
    expect(getCourseSection(index, 100).name).toBe(name);
  });
});
