import { getUnlockedThemeIds, isThemeUnlocked, UnlockContext } from './theme-unlock-service';
import { UnlockCondition, PuzzleRecord, ThemeId } from '../types';
import { themes } from './themes';

describe('ThemeUnlockService', () => {
  const createContext = (overrides?: Partial<UnlockContext>): UnlockContext => ({
    totalClears: 0,
    records: [],
    themeImageIds: new Map(),
    ...overrides,
  });

  describe('always 条件', () => {
    it('常にtrueを返す', () => {
      const condition: UnlockCondition = { type: 'always' };
      expect(isThemeUnlocked(condition, createContext())).toBe(true);
    });
  });

  describe('clearCount 条件', () => {
    it('クリア数が条件を満たす場合trueを返す', () => {
      const condition: UnlockCondition = { type: 'clearCount', count: 5 };
      expect(isThemeUnlocked(condition, createContext({ totalClears: 5 }))).toBe(true);
    });

    it('クリア数が条件を超える場合もtrueを返す', () => {
      const condition: UnlockCondition = { type: 'clearCount', count: 5 };
      expect(isThemeUnlocked(condition, createContext({ totalClears: 10 }))).toBe(true);
    });

    it('クリア数が不足する場合falseを返す', () => {
      const condition: UnlockCondition = { type: 'clearCount', count: 5 };
      expect(isThemeUnlocked(condition, createContext({ totalClears: 4 }))).toBe(false);
    });
  });

  describe('themesClear 条件', () => {
    const themeImageIds = new Map<ThemeId, string[]>([
      ['illustration-gallery', ['img1', 'img2']],
      ['world-scenery', ['img3']],
    ]);

    it('指定テーマのいずれかの画像がクリア済みならtrueを返す', () => {
      const condition: UnlockCondition = {
        type: 'themesClear',
        themeIds: ['illustration-gallery' as ThemeId],
      };
      const context = createContext({
        themeImageIds,
        records: [
          {
            imageId: 'img1',
            division: 4,
            bestScore: 8000,
            bestRank: '★★★',
            bestTime: 30,
            bestMoves: 10,
            clearCount: 1,
            lastClearDate: '2026-03-20',
          },
        ],
      });
      expect(isThemeUnlocked(condition, context)).toBe(true);
    });

    it('指定テーマの画像がクリアされていない場合falseを返す', () => {
      const condition: UnlockCondition = {
        type: 'themesClear',
        themeIds: ['illustration-gallery' as ThemeId],
      };
      expect(isThemeUnlocked(condition, createContext({ themeImageIds }))).toBe(false);
    });

    it('themeImageIdsが空の場合falseを返す', () => {
      const condition: UnlockCondition = {
        type: 'themesClear',
        themeIds: ['illustration-gallery' as ThemeId],
      };
      expect(isThemeUnlocked(condition, createContext())).toBe(false);
    });

    it('複数テーマの全てがクリアされている場合trueを返す', () => {
      const themeImageIds = new Map<ThemeId, string[]>([
        ['illustration-gallery', ['img1']],
        ['world-scenery', ['img3']],
      ]);
      const condition: UnlockCondition = {
        type: 'themesClear',
        themeIds: ['illustration-gallery' as ThemeId, 'world-scenery' as ThemeId],
      };
      const context = createContext({
        themeImageIds,
        records: [
          { imageId: 'img1', division: 4, bestScore: 8000, bestRank: '★★★', bestTime: 30, bestMoves: 10, clearCount: 1, lastClearDate: '2026-03-20' },
          { imageId: 'img3', division: 4, bestScore: 5000, bestRank: '★★☆', bestTime: 60, bestMoves: 20, clearCount: 1, lastClearDate: '2026-03-20' },
        ],
      });
      expect(isThemeUnlocked(condition, context)).toBe(true);
    });

    it('複数テーマのうち一つがクリアされていない場合falseを返す', () => {
      const themeImageIds = new Map<ThemeId, string[]>([
        ['illustration-gallery', ['img1']],
        ['world-scenery', ['img3']],
      ]);
      const condition: UnlockCondition = {
        type: 'themesClear',
        themeIds: ['illustration-gallery' as ThemeId, 'world-scenery' as ThemeId],
      };
      const context = createContext({
        themeImageIds,
        records: [
          { imageId: 'img1', division: 4, bestScore: 8000, bestRank: '★★★', bestTime: 30, bestMoves: 10, clearCount: 1, lastClearDate: '2026-03-20' },
        ],
      });
      expect(isThemeUnlocked(condition, context)).toBe(false);
    });
  });

  describe('実際のテーマの解放', () => {
    const cleared = (imageId: string, division: number, clearCount: number): PuzzleRecord => ({
      imageId,
      division,
      bestScore: 1000,
      bestRank: 'クリア',
      bestTime: 100,
      bestMoves: 100,
      clearCount,
      lastClearDate: '2026-12-26T00:00:00.000Z',
    });
    const unlockedBy = (records: PuzzleRecord[]) =>
      getUnlockedThemeIds(themes, {
        totalClears: records.reduce((sum, r) => sum + r.clearCount, 0),
        records,
      });
    const initial = ['illustration-gallery', 'world-scenery', 'nostalgia'];

    it('2×2 だけを何度解いても、初めから開いているテーマしか開かない', () => {
      const records = themes
        .filter(t => initial.includes(t.id))
        .flatMap(t => t.images.map(img => cleared(img.id, 2, 1000)));
      expect([...unlockedBy(records)]).toEqual(initial);
    });

    it('3×3 以上を5回で海と空、4×4 以上を5回で四季が開く', () => {
      expect(unlockedBy([cleared('moonlight_dancer', 3, 4)]).has('sea-and-sky')).toBe(false);

      const by3 = unlockedBy([cleared('moonlight_dancer', 3, 5)]);
      expect(by3.has('sea-and-sky')).toBe(true);
      expect(by3.has('four-seasons')).toBe(false);

      const by4 = unlockedBy([
        cleared('moonlight_dancer', 4, 3),
        cleared('camel_in_the_desert', 5, 2),
      ]);
      expect(by4.has('sea-and-sky')).toBe(true);
      expect(by4.has('four-seasons')).toBe(true);
    });
  });
});
