/**
 * Agile Quiz Sugoroku - 問題データの構造検証テスト
 */
import { QUESTIONS } from '.';
import { VALID_TAG_IDS } from './tag-master';

describe('Agile Quiz Sugoroku - 問題データの構造検証', () => {
  const expectedCategories = [
    'planning',
    'impl1',
    'test1',
    'refinement',
    'impl2',
    'test2',
    'review',
    'emergency',
  ];

  it('全カテゴリの問題データが存在する', () => {
    expectedCategories.forEach((category) => {
      expect(QUESTIONS[category]).toBeDefined();
      expect(QUESTIONS[category].length).toBeGreaterThan(0);
    });
  });

  it.each(expectedCategories)(
    '%s: 全問題にquestion(問題文), options(4択), answer(0-3)が含まれる',
    (category) => {
      QUESTIONS[category].forEach((question, _index) => {
        expect(question.question).toBeDefined();
        expect(typeof question.question).toBe('string');
        expect(question.question.length).toBeGreaterThan(0);

        expect(question.options).toBeDefined();
        expect(question.options).toHaveLength(4);
        question.options.forEach((option) => {
          expect(typeof option).toBe('string');
        });

        expect(question.answer).toBeDefined();
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThanOrEqual(3);
      });
    }
  );

  it('各カテゴリに十分な数の問題がある（5問以上）', () => {
    expectedCategories.forEach((category) => {
      expect(QUESTIONS[category].length).toBeGreaterThanOrEqual(5);
    });
  });

  it('選択肢の正解インデックスが選択肢配列の範囲内にある', () => {
    expectedCategories.forEach((category) => {
      QUESTIONS[category].forEach((question) => {
        expect(question.answer).toBeLessThan(question.options.length);
      });
    });
  });

  describe('タグ検証', () => {
    it('全問題にtagsフィールドが存在する', () => {
      expectedCategories.forEach((category) => {
        QUESTIONS[category].forEach((question, _index) => {
          expect(question.tags).toBeDefined();
          expect(Array.isArray(question.tags)).toBe(true);
          expect(question.tags!.length).toBeGreaterThanOrEqual(1);
        });
      });
    });

    it('全タグがマスタ定義に存在する', () => {
      expectedCategories.forEach((category) => {
        QUESTIONS[category].forEach((question, _index) => {
          question.tags?.forEach((tag) => {
            expect(VALID_TAG_IDS).toContain(tag);
          });
        });
      });
    });

    it('タグマスタに重複IDがない', () => {
      const unique = new Set(VALID_TAG_IDS);
      expect(unique.size).toBe(VALID_TAG_IDS.length);
    });

    it('全問題にexplanation（解説）が存在する', () => {
      expectedCategories.forEach((category) => {
        QUESTIONS[category].forEach((question, _index) => {
          expect(question.explanation).toBeDefined();
          expect(typeof question.explanation).toBe('string');
          expect(question.explanation!.length).toBeGreaterThan(0);
        });
      });
    });

    it('全タグが最低1問で使用されている', () => {
      const usedTags = new Set<string>();
      expectedCategories.forEach((category) => {
        QUESTIONS[category].forEach((question) => {
          question.tags?.forEach((tag) => usedTags.add(tag));
        });
      });
      VALID_TAG_IDS.forEach((tagId) => {
        expect(usedTags.has(tagId)).toBe(true);
      });
    });

    it('下位タグが最小問題数を満たす（出題バランス）', () => {
      const MIN_COUNT: Record<string, number> = {
        'design-patterns': 25,
        agile: 25,
        'ci-cd': 25,
        'data-structures': 24,
        estimation: 24,
        programming: 24,
        refactoring: 24,
        ai: 30,
      };
      const counts: Record<string, number> = {};
      expectedCategories.forEach((category) => {
        QUESTIONS[category].forEach((q) => {
          q.tags?.forEach((tag) => {
            counts[tag] = (counts[tag] ?? 0) + 1;
          });
        });
      });
      Object.entries(MIN_COUNT).forEach(([tag, min]) => {
        expect(counts[tag] ?? 0).toBeGreaterThanOrEqual(min);
      });
    });
  });

  describe('選択肢の長さから正解を当てられない', () => {
    /** 正解だけが、ほかの3つのどれよりも長い（または短い）問題の割合 */
    const lengthRatios = (category: string) => {
      const questions = QUESTIONS[category];
      let longest = 0;
      let shortest = 0;
      questions.forEach(({ options, answer }) => {
        const others = options.filter((_, i) => i !== answer).map((o) => o.length);
        if (options[answer].length > Math.max(...others)) longest++;
        if (options[answer].length < Math.min(...others)) shortest++;
      });
      return { longest: longest / questions.length, shortest: shortest / questions.length };
    };

    it.each(expectedCategories)('%s: 正解だけが最も長い問題は40%以下', (category) => {
      expect(lengthRatios(category).longest).toBeLessThanOrEqual(0.4);
    });

    it.each(expectedCategories)('%s: 正解だけが最も短い問題も40%以下', (category) => {
      expect(lengthRatios(category).shortest).toBeLessThanOrEqual(0.4);
    });
  });

  it('問題文が重複していない', () => {
    const texts = expectedCategories.flatMap((c) => QUESTIONS[c].map((q) => q.question));
    expect(texts.filter((t, i) => texts.indexOf(t) !== i)).toEqual([]);
  });

  it('1問の中で選択肢が重複していない', () => {
    const duplicated = expectedCategories.flatMap((c) =>
      QUESTIONS[c].filter((q) => new Set(q.options).size !== q.options.length).map((q) => q.question));
    expect(duplicated).toEqual([]);
  });

  it.each(expectedCategories)('%s: 全問に難度があり、3段階とも5問以上ある', (category) => {
    const levels = QUESTIONS[category].map((q) => q.level);
    [1, 2, 3].forEach((level) => {
      expect(levels.filter((l) => l === level).length).toBeGreaterThanOrEqual(5);
    });
    expect(levels.every((l) => l === 1 || l === 2 || l === 3)).toBe(true);
  });
});
