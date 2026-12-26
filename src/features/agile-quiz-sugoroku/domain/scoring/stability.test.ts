/**
 * 安定性の計算のテスト
 */
import { createSeededRandom } from '../../../../tests/seeded-random';
import { EVENTS } from '../constants';
import { computeDebtDelta } from '../quiz';
import { calculateStability } from './stability';

/** 決まった正答率で、返済せずに最後まで遊んだときの安定性 */
const playStability = (sprintCount: number, correctRate: number, random: () => number): number => {
  let debt = 0;
  for (let sprint = 0; sprint < sprintCount; sprint++) {
    for (const event of EVENTS) debt += computeDebtDelta(random() < correctRate, event.id);
  }
  return calculateStability(debt, sprintCount);
};

/** 何度も遊んだ平均 */
const averageStability = (sprintCount: number, correctRate: number): number => {
  const random = createSeededRandom(253);
  const games = 2000;
  let total = 0;
  for (let i = 0; i < games; i++) total += playStability(sprintCount, correctRate, random);
  return total / games;
};

describe('calculateStability', () => {
  it('負債が無ければ100、多すぎても0より下がらない', () => {
    expect(calculateStability(0, 3)).toBe(100);
    expect(calculateStability(1000, 3)).toBe(0);
  });

  it('3スプリントでは、負債 1pt につき 1.5 下がる', () => {
    expect(calculateStability(20, 3)).toBeCloseTo(70);
  });

  it('スプリントを1つも終えていなくても計算できる', () => {
    expect(calculateStability(5, 0)).toBeCloseTo(calculateStability(5, 1));
  });

  it.each([0.5, 0.7, 0.9])('正答率 %f なら、3スプリントと8スプリントの差は平均3以内', (correctRate) => {
    const difference = averageStability(3, correctRate) - averageStability(8, correctRate);
    expect(Math.abs(difference)).toBeLessThanOrEqual(3);
  });
});
