/**
 * 解放条件の変更で、解放済みのテーマを取り上げないことのテスト
 */
import { keepUnlockedThemes } from './keep-unlocked-themes';
import { getUnlockedThemeIds } from '../../domain/theme/theme-unlock-service';
import { themes } from '../../domain/theme/themes';
import { PuzzleRecord } from '../../domain/types';
import { LocalKeptThemesStorage } from '../../infrastructure/storage/kept-themes-store';
import { LocalTotalClearsStorage } from '../../infrastructure/storage/total-clears-store';

const kept = new LocalKeptThemesStorage();
const total = new LocalTotalClearsStorage();
const start = (clears?: number) => {
  localStorage.clear();
  if (clears !== undefined) localStorage.setItem('puzzle_total_clears', String(clears));
  return keepUnlockedThemes(kept, total);
};
const cleared2x2 = (imageId: string, clearCount: number): PuzzleRecord => ({
  imageId,
  division: 2,
  bestScore: 3000,
  bestRank: '★★★',
  bestTime: 10,
  bestMoves: 6,
  clearCount,
  lastClearDate: '2026-12-01T00:00:00.000Z',
});

describe('keepUnlockedThemes', () => {
  it.each([
    [undefined, []],
    [4, []],
    [5, ['sea-and-sky']],
    [9, ['sea-and-sky']],
    [10, ['sea-and-sky', 'four-seasons']],
  ])('累計 %s 回の人は、以前の条件で開いていた %j を保つ', (clears, expected) => {
    expect(start(clears)).toEqual(expected);
  });

  it('2×2 だけで開いていた人も、開いたままになる', () => {
    const keptThemeIds = start(10);
    const records = [cleared2x2('moonlight_dancer', 10)];
    const unlocked = getUnlockedThemeIds(themes, { totalClears: 10, records, keptThemeIds });
    expect(unlocked.has('sea-and-sky')).toBe(true);
    expect(unlocked.has('four-seasons')).toBe(true);
  });

  it('控えるのは最初だけで、後から累計が増えても以前の条件では開かない', () => {
    expect(start(4)).toEqual([]);
    localStorage.setItem('puzzle_total_clears', '100');
    expect(keepUnlockedThemes(kept, total)).toEqual([]);
  });

  it('控えが壊れていたら、取り直す', () => {
    start(10);
    localStorage.setItem('puzzle_kept_themes', '"broken"');
    expect(keepUnlockedThemes(kept, total)).toEqual(['sea-and-sky', 'four-seasons']);
  });
});
