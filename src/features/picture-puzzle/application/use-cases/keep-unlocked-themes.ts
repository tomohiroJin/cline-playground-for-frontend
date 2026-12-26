import { getLegacyUnlockedThemeIds } from '../../domain/theme/theme-unlock-service';
import { ThemeId } from '../../domain/types';
import { KeptThemesStorage, TotalClearsStorage } from '../ports/storage-port';

/**
 * 解放条件が変わる前に解放していたテーマを、開いたままにするために控える。
 *
 * 控えるのは最初の1回だけ。後から累計クリア数が増えても、以前の条件では解放しない。
 *
 * @returns 開いたままにするテーマ
 */
export const keepUnlockedThemes = (
  keptThemesStorage: KeptThemesStorage,
  totalClearsStorage: Pick<TotalClearsStorage, 'get'>
): ThemeId[] => {
  const kept = keptThemesStorage.get();
  if (kept) return kept;

  const themeIds = getLegacyUnlockedThemeIds(totalClearsStorage.get());
  keptThemesStorage.save(themeIds);
  return themeIds;
};
