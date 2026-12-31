/**
 * 負債と返済の釣り合いのテスト
 *
 * 決まった正答率で最後まで遊ぶ計算を何度も繰り返し、平均の総合スコアを比べる。
 * 人にとっての難しさではなく、規則の損得だけを確かめる。
 */
import { createSeededRandom } from '../../../../tests/seeded-random';
import { INITIAL_GAME_STATS } from '../constants';
import { computeDebtDelta, nextGameStats } from '../quiz';
import { calculateStability, calculateTotalScore } from '../scoring';
import type { Difficulty, GameStats } from '../types';
import { canRepayDebt, getScoringCorrectRate, repayDebt } from './debt-repayment';
import { createEvents } from './event-generator';

const SPRINTS = 3;
const SPEED = 6;
const GAMES = 6000;

interface Play {
  correctRate: number;
  difficulty?: Difficulty;
  /** 最後のスプリントを始めるときの負債（指定すると、それまでの負債を置き換える） */
  lastDebt?: number;
  /** 最後のスプリントで返済を選ぶか */
  repay?: boolean;
}

/** 最後まで1回遊んだ結果 */
const play = ({ correctRate, difficulty = 'normal', lastDebt, repay = false }: Play, random: () => number) => {
  let stats: GameStats = { ...INITIAL_GAME_STATS };
  for (let sprint = 0; sprint < SPRINTS; sprint++) {
    const isLast = sprint === SPRINTS - 1;
    if (isLast && lastDebt !== undefined) stats = { ...stats, debt: lastDebt };
    const isRepaying = isLast && repay && canRepayDebt(sprint, stats.debt);
    if (isRepaying) stats = { ...stats, debt: repayDebt(stats.debt) };
    for (const { id } of createEvents(sprint, stats.debt, random, difficulty)) {
      const correct = random() < correctRate;
      stats = nextGameStats(
        stats, { correct, speed: SPEED, eventId: id }, computeDebtDelta(correct, id, difficulty), isRepaying,
      );
    }
  }
  const score = calculateTotalScore(
    getScoringCorrectRate(stats), calculateStability(stats.debt, SPRINTS), SPEED, difficulty,
  );
  return { score, emergencies: stats.emergencyCount };
};

const playMany = (options: Play) => {
  const random = createSeededRandom(455);
  return Array.from({ length: GAMES }, () => play(options, random));
};
const averageScore = (results: { score: number }[]) =>
  results.reduce((sum, { score }) => sum + score, 0) / results.length;

/** 返済したほうが何点得か（負なら損） */
const repaymentGain = (options: Play) =>
  averageScore(playMany({ ...options, repay: true })) - averageScore(playMany(options));

describe('負債と返済の釣り合い', () => {
  it.each([0.25, 0.5, 0.8, 0.95])('正答率 %f で、緊急対応に当たった回は、当たらなかった回より平均点が低い', (correctRate) => {
    const results = playMany({ correctRate });
    const hit = results.filter(r => r.emergencies > 0);
    const calm = results.filter(r => r.emergencies === 0);
    expect(averageScore(hit)).toBeLessThan(averageScore(calm));
  });

  it.each([0.5, 0.65, 0.8, 0.95])('正答率 %f で、返済は負債が少なければ損、多ければ得になる', (correctRate) => {
    expect(repaymentGain({ correctRate, lastDebt: 5 })).toBeLessThan(0);
    expect(repaymentGain({ correctRate, lastDebt: 30 })).toBeGreaterThan(0);
  });

  it('同じ負債でも、よく正解する人ほど返済の損が大きい', () => {
    expect(repaymentGain({ correctRate: 0.4, lastDebt: 15 })).toBeGreaterThan(0);
    expect(repaymentGain({ correctRate: 0.95, lastDebt: 15 })).toBeLessThan(0);
  });

  it('Easy では、緊急対応に当たる割合が Normal の半分より少ない', () => {
    const hitRate = (difficulty: Difficulty) =>
      playMany({ correctRate: 0.4, difficulty }).filter(r => r.emergencies > 0).length / GAMES;
    expect(hitRate('easy')).toBeLessThan(hitRate('normal') / 2);
  });
});
