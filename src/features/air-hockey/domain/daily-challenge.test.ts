import { FIELDS } from './config';
import { generateDailySeed, generateDailyChallenge, summarizeDailyClears } from './daily-challenge';

describe('generateDailySeed', () => {
  it('同一日付で同一シード値が生成される', () => {
    const date = new Date('2026-03-07');
    const seed1 = generateDailySeed(date);
    const seed2 = generateDailySeed(date);
    expect(seed1).toBe(seed2);
  });

  it('異なる日付で異なるシード値が生成される', () => {
    const date1 = new Date('2026-03-07');
    const date2 = new Date('2026-03-08');
    const seed1 = generateDailySeed(date1);
    const seed2 = generateDailySeed(date2);
    expect(seed1).not.toBe(seed2);
  });
});

describe('generateDailyChallenge', () => {
  it('同一日付で同一チャレンジが生成される', () => {
    const date = new Date('2026-03-07');
    const challenge1 = generateDailyChallenge(date);
    const challenge2 = generateDailyChallenge(date);
    expect(challenge1).toEqual(challenge2);
  });

  it('チャレンジに必要なプロパティがある', () => {
    const challenge = generateDailyChallenge(new Date('2026-03-07'));
    expect(challenge.date).toBe('2026-03-07');
    expect(challenge.fieldId).toBeDefined();
    expect(challenge.difficulty).toBeDefined();
    expect(challenge.winScore).toBeGreaterThan(0);
    expect(challenge.modifiers).toBeDefined();
    expect(challenge.title).toBeDefined();
  });

  it('フィールドIDが有効なフィールドである', () => {
    const challenge = generateDailyChallenge(new Date('2026-03-07'));
    const fieldIds = FIELDS.map(f => f.id);
    expect(fieldIds).toContain(challenge.fieldId);
  });

  it('難易度が有効な値である', () => {
    const challenge = generateDailyChallenge(new Date('2026-03-07'));
    expect(['easy', 'normal', 'hard']).toContain(challenge.difficulty);
  });

  it('異なる日付で異なるチャレンジが生成される', () => {
    const c1 = generateDailyChallenge(new Date('2026-03-07'));
    const c2 = generateDailyChallenge(new Date('2026-03-08'));
    // 少なくとも日付が異なる
    expect(c1.date).not.toBe(c2.date);
  });
});

describe('日ごとの変化', () => {
  /** 指定した日から days 日分のチャレンジ */
  const challengesFrom = (year: number, month: number, days: number) =>
    Array.from({ length: days }, (_, i) => generateDailyChallenge(new Date(year, month, 1 + i, 12)));

  it('どの月でも、特殊ルール・フィールド・難易度が片寄らない', () => {
    for (let month = 0; month < 12; month++) {
      const challenges = challengesFrom(2026, month, 28);
      expect(new Set(challenges.map(c => c.title)).size).toBeGreaterThanOrEqual(5);
      expect(new Set(challenges.map(c => c.fieldId)).size).toBeGreaterThanOrEqual(4);
      expect(new Set(challenges.map(c => c.difficulty)).size).toBe(3);
    }
  });

  it('1年で、7種類のルールがどれも30日以上出る', () => {
    const counts = new Map<string, number>();
    for (const { title } of challengesFrom(2026, 0, 365)) counts.set(title, (counts.get(title) ?? 0) + 1);
    expect(counts.size).toBe(7);
    expect(Math.min(...counts.values())).toBeGreaterThanOrEqual(30);
  });
});

describe('summarizeDailyClears', () => {
  it.each([
    ['1日もクリアしていない', [], '2026-03-07', 0, 0],
    ['今日を含めて続いている', ['2026-03-05', '2026-03-06', '2026-03-07'], '2026-03-07', 3, 3],
    ['今日がまだでも、昨日までの連続は残る', ['2026-03-05', '2026-03-06'], '2026-03-07', 2, 2],
    ['1日あくと、連続は切れる', ['2026-03-04', '2026-03-05'], '2026-03-07', 0, 2],
    ['途中であいた日より前は数えない', ['2026-03-04', '2026-03-06', '2026-03-07'], '2026-03-07', 2, 3],
    ['月と年をまたぐ', ['2025-12-31', '2026-01-01'], '2026-01-01', 2, 2],
    ['うるう年の2月をまたぐ', ['2028-02-28', '2028-02-29', '2028-03-01'], '2028-03-01', 3, 3],
  ])('%s', (_label, dates, today, streak, total) => {
    expect(summarizeDailyClears(dates, today)).toEqual({ streak, total });
  });
});
