/**
 * 百鬼うつし・暁 E2E: 亥の刻を、決まった入力列で12手生き延びる
 *
 * 乱数を使わないので、同じ入力列からはいつも同じ結果になる。
 * 位置は、各マスの data-x・data-y と、駒の data-piece で確かめる。
 */
import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const cellAt = (page: Page, x: number, y: number): Locator => page.locator(`[data-x="${x}"][data-y="${y}"]`);

const playerAt = (page: Page, x: number, y: number): Locator => cellAt(page, x, y).locator('[data-piece="player"]');

const oniAt = (page: Page, x: number, y: number): Locator =>
  cellAt(page, x, y).locator('[data-piece="yokai"][data-yokai="oni"]');

test.describe('百鬼うつし・暁 - 亥の刻', () => {
  test('決まった入力列で、鬼をやり過ごして12手生き延びる', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/hyakki-akatsuki?e2e=1');

    const status = page.getByRole('status');
    const waitButton = page.getByRole('button', { name: 'どっこいしょ' });

    // 最初の配置: 7×7 の盤面、プレイヤーは中央、鬼は右端
    await expect(page.locator('[data-x][data-y]')).toHaveCount(49);
    await expect(playerAt(page, 3, 3)).toBeVisible();
    await expect(oniAt(page, 6, 2)).toBeVisible();
    await expect(cellAt(page, 5, 2)).toHaveAttribute('data-danger', 'next');
    await expect(status).toHaveText('残り 12 手');

    // 1〜3手: 矢印キー、WASD、タップで南へ下がる
    await page.keyboard.press('ArrowDown');
    await expect(playerAt(page, 3, 4)).toBeVisible();
    await expect(oniAt(page, 5, 2)).toBeVisible();
    await page.keyboard.press('s');
    await expect(playerAt(page, 3, 5)).toBeVisible();
    await cellAt(page, 3, 6).click();
    await expect(playerAt(page, 3, 6)).toBeVisible();
    await expect(oniAt(page, 3, 2)).toBeVisible();
    await expect(status).toHaveText('残り 9 手');

    // 4〜6手: 待機して、鬼が西へ抜けるのを待つ
    for (const remaining of [8, 7, 6]) {
      await waitButton.click();
      await expect(status).toHaveText(`残り ${remaining} 手`);
    }
    await expect(oniAt(page, 1, 3)).toBeVisible();

    // 7〜8手: 左右へ1歩ずつ
    await page.keyboard.press('a');
    await expect(playerAt(page, 2, 6)).toBeVisible();
    await page.keyboard.press('d');
    await expect(playerAt(page, 3, 6)).toBeVisible();

    // 9〜10手: 鬼がすぐ北の列を東へ戻る間、待機する
    await waitButton.click();
    await expect(oniAt(page, 3, 4)).toBeVisible();
    await waitButton.click();
    await expect(status).toHaveText('残り 2 手');

    // 11〜12手: 鬼の後ろを北へ上がる
    await page.keyboard.press('ArrowUp');
    await expect(playerAt(page, 3, 5)).toBeVisible();
    await page.keyboard.press('w');

    await expect(status).toHaveText('12手、生き延びた。');
    await expect(page.locator('[data-status="survived"]')).toBeVisible();
    await expect(playerAt(page, 3, 4)).toBeVisible();
    await expect(oniAt(page, 6, 4)).toBeVisible();
    await expect(waitButton).toBeDisabled();
    expect(errors).toEqual([]);
  });
});
