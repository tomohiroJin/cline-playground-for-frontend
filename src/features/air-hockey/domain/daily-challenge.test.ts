import { FIELDS } from './config';
import { generateDailySeed, generateDailyChallenge } from './daily-challenge';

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
