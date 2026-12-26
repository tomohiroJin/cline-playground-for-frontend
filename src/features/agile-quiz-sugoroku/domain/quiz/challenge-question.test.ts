/**
 * チャレンジの出題（難度つき）のテスト
 */
import { createSeededRandom } from '../../../../tests/seeded-random';
import type { Question, QuestionLevel, QuestionsByCategory } from '../types';
import { getChallengeLevel, pickChallengeQuestion } from './challenge-question';
import { QUESTIONS } from './questions';

/** 難度だけを指定した問題を作る */
const makeQuestion = (question: string, level?: QuestionLevel): Question => ({
  question,
  options: ['a', 'b', 'c', 'd'],
  answer: 0,
  level,
});

describe('getChallengeLevel - 正解数に応じた難度', () => {
  it.each([
    [0, 1],
    [4, 1],
    [5, 2],
    [9, 2],
    [10, 3],
    [100, 3],
  ])('%i問正解した後は難度%i', (correctCount, level) => {
    expect(getChallengeLevel(correctCount)).toBe(level);
  });
});

describe('pickChallengeQuestion - チャレンジの出題', () => {
  /** 全問正解で count 問まで進めたときの出題を返す */
  const play = (questions: QuestionsByCategory, count: number, seed: number): Question[] => {
    const randomFn = createSeededRandom(seed);
    const used: Record<string, Set<number>> = {};
    const picked: Question[] = [];
    for (let correctCount = 0; correctCount < count; correctCount++) {
      const result = pickChallengeQuestion(questions, { usedByCategory: used, correctCount, randomFn });
      if (!result) break;
      used[result.category] = new Set([...(used[result.category] ?? []), result.index]);
      picked.push(result.question);
    }
    return picked;
  };

  it('実際の問題で、後半は前半より難しい', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const levels = play(QUESTIONS, 20, seed).map((q) => q.level);
      expect(levels.slice(0, 5)).toEqual(Array(5).fill(1));
      expect(levels.slice(5, 10)).toEqual(Array(5).fill(2));
      expect(levels.slice(10)).toEqual(Array(10).fill(3));
    }
  });

  it('全部の問題を1回ずつ出し、使い切ったら null を返す', () => {
    const total = Object.values(QUESTIONS).flat().length;
    const picked = play(QUESTIONS, total + 1, 1);
    expect(picked).toHaveLength(total);
    expect(new Set(picked).size).toBe(total);
  });

  it('目標の難度が残っていなければ、近い難度から選ぶ', () => {
    const questions = {
      a: [makeQuestion('易', 1)],
      b: [makeQuestion('中', 2)],
    };
    expect(play(questions, 2, 1).map((q) => q.question)).toEqual(['易', '中']);
    const hard = pickChallengeQuestion(questions, { usedByCategory: {}, correctCount: 10, randomFn: () => 0 });
    expect(hard?.question.question).toBe('中');
  });

  it('同じだけ離れていれば、難しい方を選ぶ', () => {
    const questions = { a: [makeQuestion('易', 1), makeQuestion('難', 3)] };
    const result = pickChallengeQuestion(questions, { usedByCategory: {}, correctCount: 5, randomFn: () => 0 });
    expect(result?.question.question).toBe('難');
  });
});
