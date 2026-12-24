import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { GAMES } from './games';
import { LAYOUT_ROUTES } from './hooks/useFullScreenRoute';

const featuresDir = join(__dirname, 'features');

it('features の全フォルダに manifest があり、登録表と過不足なく一致する', () => {
  const folders = readdirSync(featuresDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  expect(folders.filter((f) => !existsSync(join(featuresDir, f, 'manifest.ts')))).toEqual([]);
  expect(GAMES.map((g) => g.id).sort()).toEqual(folders.sort());
});

it('id と path が重複しない', () => {
  expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
  expect(new Set(GAMES.map((g) => g.path)).size).toBe(GAMES.length);
});

it('path がトップと情報ページの path と重ならない', () => {
  expect(GAMES.map((g) => g.path).filter((path) => LAYOUT_ROUTES.has(path))).toEqual([]);
});

it.each(GAMES.map((g) => [g.id, g] as const))('%s の項目が正しい形をしている', (_id, g) => {
  expect(g.path).toMatch(/^\/[a-z0-9-]+$/);
  expect(g.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  for (const text of [g.title, g.cardDescription, g.seoDescription, g.cardImage]) {
    expect(text).not.toBe('');
  }
});
