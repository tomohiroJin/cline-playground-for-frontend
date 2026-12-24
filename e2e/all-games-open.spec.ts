/**
 * 全ゲームのページと一覧ページが実ブラウザで開くことの確認
 *
 * Playwright は画像を読み込む manifest を import できないため、
 * 対象のゲームは public/sitemap.xml から組み立てる。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect } from '@playwright/test';

/** ゲームではないページ */
const NON_GAME_PATHS = ['/', '/about', '/privacy-policy', '/terms', '/contact'];

const sitemap = readFileSync(resolve(__dirname, '../public/sitemap.xml'), 'utf-8');
const gamePaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((match) => new URL(match[1]).pathname)
  .filter((path) => !NON_GAME_PATHS.includes(path));

expect(gamePaths.length).toBeGreaterThan(0);

for (const path of gamePaths) {
  test(`${path} が開く`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${path}?e2e=1`);
    await expect(page).toHaveTitle(/ \| Game Platform$/);
    await expect(page.getByText('Loading game...')).toHaveCount(0);
    await expect(page.locator('#main-content > *').first()).toBeAttached();
    await expect(page.getByText('予期せぬエラーが発生しました')).toHaveCount(0); // ErrorBoundary の見出し
    expect(errors).toEqual([]);
  });
}

test('一覧ページに全ゲームのカードと画像が表示される', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');

  const cards = page.getByRole('link', { name: / ゲームをプレイする$/ });
  await expect(cards).toHaveCount(gamePaths.length);

  // 4枚目以降の画像は表示域に近づくまで読み込まれないため、1枚ずつ下へ送る
  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    const image = card.locator('img');
    await expect(image).toBeAttached();
    await expect
      .poll(() =>
        image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)
      )
      .toBe(true);
  }
  expect(errors).toEqual([]);
});
