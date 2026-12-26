import { selectDailyPuzzle, DAILY_DIVISIONS } from './select-daily-puzzle';
import { Theme } from '../../domain/types';
import { themes as realThemes } from '../../domain/theme/themes';
import { dateStringToSeed } from '../../domain/puzzle/value-objects/seed';

const themes: Theme[] = [
  {
    id: 'illustration-gallery',
    name: 'イラストギャラリー',
    description: 'd',
    unlockCondition: { type: 'always' },
    images: [
      { id: 'img_a', filename: 'a.webp', alt: 'A', themeId: 'illustration-gallery', hasVideo: false },
      { id: 'img_b', filename: 'b.webp', alt: 'B', themeId: 'illustration-gallery', hasVideo: false },
    ],
  },
  {
    id: 'mystery',
    name: 'ミステリー',
    description: 'd',
    unlockCondition: { type: 'themesClear', themeIds: [] },
    images: [
      { id: 'img_c', filename: 'c.webp', alt: 'C', themeId: 'mystery', hasVideo: false },
    ],
  },
];

describe('selectDailyPuzzle', () => {
  it('同一シードは同一の出題（作品・難易度）を返す', () => {
    const a = selectDailyPuzzle(themes, 20260709);
    const b = selectDailyPuzzle(themes, 20260709);
    expect(a).toEqual(b);
  });

  it('難易度は DAILY_DIVISIONS のいずれか', () => {
    const daily = selectDailyPuzzle(themes, 20260709);
    expect(DAILY_DIVISIONS).toContain(daily.division);
  });

  it('未開館テーマ(mystery)の作品も選ばれ得る（全画像が対象）', () => {
    // seed % 3 === 2 で3枚目(img_c, mystery)が選ばれるシードを探す
    const seed = [0, 1, 2].map(n => n).find(n => n % 3 === 2) ?? 2;
    const daily = selectDailyPuzzle(themes, seed);
    // 全画像フラット [img_a, img_b, img_c] の index 2
    expect(daily.imageId).toBe('img_c');
    expect(daily.filename).toBe('c.webp');
  });

  it('どの作品も、1年のうちに3つの難易度すべてで出題される', () => {
    const divisionsByImage = new Map<string, Set<number>>();
    for (let day = 0; day < 365; day++) {
      const date = new Date(Date.UTC(2027, 0, 1 + day)).toISOString().slice(0, 10).replace(/-/g, '');
      const { imageId, division } = selectDailyPuzzle(realThemes, dateStringToSeed(date));
      divisionsByImage.set(imageId, (divisionsByImage.get(imageId) ?? new Set()).add(division));
    }
    expect(divisionsByImage.size).toBe(realThemes.flatMap(t => t.images).length);
    for (const divisions of divisionsByImage.values()) {
      expect(divisions.size).toBe(DAILY_DIVISIONS.length);
    }
  });
});
