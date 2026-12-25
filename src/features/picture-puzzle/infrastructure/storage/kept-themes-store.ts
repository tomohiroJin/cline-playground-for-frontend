/**
 * 条件が変わる前に解放していたテーマのストア — KeptThemesStorage ポートの localStorage 実装
 */
import { ThemeId } from '../../domain/types';
import { KeptThemesStorage } from '../../application/ports/storage-port';
import { readLocalStorage, writeLocalStorage } from './local-storage-adapter';

const KEPT_THEMES_KEY = 'puzzle_kept_themes';

/** localStorage ベースの実装 */
export class LocalKeptThemesStorage implements KeptThemesStorage {
  get(): ThemeId[] | undefined {
    const value = readLocalStorage<unknown>(KEPT_THEMES_KEY, null);
    return Array.isArray(value) ? (value as ThemeId[]) : undefined;
  }

  save(themeIds: readonly ThemeId[]): void {
    writeLocalStorage(KEPT_THEMES_KEY, themeIds);
  }
}
