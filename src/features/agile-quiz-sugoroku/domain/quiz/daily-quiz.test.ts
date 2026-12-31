/**
 * デイリークイズの出題のテスト
 */
import { QUESTIONS } from './questions';
import { getDailyQuestions, seededRandom, dateSeed } from './daily-quiz';

/** 2026-01-01 から続く日付 */
const daysFrom2026 = (count: number): Date[] =>
  Array.from({ length: count }, (_, i) => new Date(2026, 0, 1 + i));

describe('daily-quiz', () => {
  describe('dateSeed', () => {
    it('同じ日付から同じシード値を生成する', () => {
      const d1 = new Date('2026-03-07');
      const d2 = new Date('2026-03-07');
      expect(dateSeed(d1)).toBe(dateSeed(d2));
    });

    it('異なる日付から異なるシード値を生成する', () => {
      const d1 = new Date('2026-03-07');
      const d2 = new Date('2026-03-08');
      expect(dateSeed(d1)).not.toBe(dateSeed(d2));
    });
  });

  describe('seededRandom', () => {
    it('同じシードから同じ乱数列を返す', () => {
      const rng1 = seededRandom(12345);
      const rng2 = seededRandom(12345);
      const seq1 = [rng1(), rng1(), rng1()];
      const seq2 = [rng2(), rng2(), rng2()];
      expect(seq1).toEqual(seq2);
    });

    it('0以上1未満の値を返す', () => {
      const rng = seededRandom(42);
      for (let i = 0; i < 100; i++) {
        const val = rng();
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThan(1);
      }
    });

    it('異なるシードから異なる乱数列を返す', () => {
      const rng1 = seededRandom(1);
      const rng2 = seededRandom(2);
      expect([rng1(), rng1(), rng1()]).not.toEqual([rng2(), rng2(), rng2()]);
    });

    it('シード 0 は 1 と同じ乱数列になる', () => {
      const rng0 = seededRandom(0);
      const rng1 = seededRandom(1);
      const seq0 = [rng0(), rng0(), rng0()];
      expect(seq0).toEqual([rng1(), rng1(), rng1()]);
      expect(seq0.every((value) => value > 0 && value < 1)).toBe(true);
    });
  });

  describe('getDailyQuestions', () => {
    it('5問を返す', () => {
      const questions = getDailyQuestions(new Date('2026-03-07'));
      expect(questions).toHaveLength(5);
    });

    it('同じ日付では同じ問題を返す', () => {
      const q1 = getDailyQuestions(new Date('2026-03-07'));
      const q2 = getDailyQuestions(new Date('2026-03-07'));
      expect(q1.map(q => q.question)).toEqual(q2.map(q => q.question));
    });

    it('異なる日付では異なる問題を返す', () => {
      const q1 = getDailyQuestions(new Date('2026-03-07'));
      const q2 = getDailyQuestions(new Date('2026-03-08'));
      // 5問全部同じになることはほぼありえない
      const texts1 = q1.map(q => q.question);
      const texts2 = q2.map(q => q.question);
      expect(texts1).not.toEqual(texts2);
    });

    it('各問題が必要なプロパティを持つ', () => {
      const questions = getDailyQuestions(new Date('2026-03-07'));
      questions.forEach(q => {
        expect(q).toHaveProperty('question');
        expect(q).toHaveProperty('options');
        expect(q).toHaveProperty('answer');
      });
    });

    it('同じ日なら、選択肢の並びと正解の位置も同じになる', () => {
      const morning = getDailyQuestions(new Date(2026, 2, 7, 0, 5));
      const night = getDailyQuestions(new Date(2026, 2, 7, 23, 55));
      expect(night).toEqual(morning);
    });

    it('正解の位置は偏らず、1番から4番に散らばる', () => {
      const counts = [0, 0, 0, 0];
      daysFrom2026(200).flatMap(getDailyQuestions).forEach(q => { counts[q.answer] += 1; });
      // 1000問なので、偏りが無ければ1か所あたり250前後
      counts.forEach(count => {
        expect(count).toBeGreaterThan(200);
        expect(count).toBeLessThan(300);
      });
    });

    it('並べ替えても、選択肢の中身と正解は元の問題のまま', () => {
      const originals = Object.values(QUESTIONS).flat();
      daysFrom2026(30).flatMap(getDailyQuestions).forEach(q => {
        const original = originals.find(o =>
          o.question === q.question && o.options[o.answer] === q.options[q.answer]);
        expect([...q.options].sort()).toEqual([...original!.options].sort());
      });
    });
  });
});
