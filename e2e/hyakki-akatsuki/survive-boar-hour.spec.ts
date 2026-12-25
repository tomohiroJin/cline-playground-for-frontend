/**
 * 百鬼うつし・暁 E2E: 亥の刻（行列4体）を、決まった入力列で遊ぶ
 *
 * 乱数を使わないので、同じ入力列からはいつも同じ結果になる。
 * 位置は、各マスの data-x・data-y と、駒の data-piece・data-yokai で確かめる。
 */
import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const PLAY_LOG_KEY = 'hyakki-akatsuki:v1:play-log';

const cellAt = (page: Page, x: number, y: number): Locator => page.locator(`[data-x="${x}"][data-y="${y}"]`);

const playerAt = (page: Page, x: number, y: number): Locator => cellAt(page, x, y).locator('[data-piece="player"]');

const yokaiAt = (page: Page, yokai: string, x: number, y: number): Locator =>
  cellAt(page, x, y).locator(`[data-piece="yokai"][data-yokai="${yokai}"]`);

const rangeKeys = (page: Page, yokai: string): Promise<string[]> =>
  page
    .locator(`[data-range="${yokai}"]`)
    .evaluateAll((cells) => cells.map((cell) => `${cell.getAttribute('data-x')},${cell.getAttribute('data-y')}`).sort());

test.describe('百鬼うつし・暁 - 亥の刻', () => {
  test('決まった入力列で、傘・目・狐を見覚えて12手生き延びる', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/hyakki-akatsuki?e2e=1');

    const status = page.getByRole('status');
    const score = page.getByTestId('score');
    const memorized = page.getByRole('list', { name: '見覚えた妖怪' }).getByRole('listitem');
    const waitButton = page.getByRole('button', { name: 'どっこいしょ' });

    // 最初の配置: 7×7 の盤面、プレイヤーは中央、先頭の鬼だけが右端にいる
    await expect(page.locator('[data-x][data-y]')).toHaveCount(49);
    await expect(playerAt(page, 3, 3)).toBeVisible();
    await expect(yokaiAt(page, 'oni', 6, 2)).toBeVisible();
    await expect(page.locator('[data-piece="yokai"]')).toHaveCount(1);
    await expect(cellAt(page, 5, 2)).toHaveAttribute('data-danger', 'next');
    await expect(status).toHaveText('残り 12 手');
    await expect(score).toHaveText('0');

    // 札にマウスを乗せると、その妖怪が次の手で危険にするマスを囲む
    await yokaiAt(page, 'oni', 6, 2).hover();
    expect(await rangeKeys(page, 'oni')).toEqual(['4,1', '4,2', '4,3', '5,1', '5,2', '5,3', '6,1', '6,2', '6,3']);
    await page.mouse.move(0, 0);
    await expect(page.locator('[data-range]')).toHaveCount(0);

    // 1〜3手: 鬼をやり過ごす位置へ（矢印キー、タップ、待機）
    await page.keyboard.press('ArrowDown');
    await expect(playerAt(page, 3, 4)).toBeVisible();
    await cellAt(page, 4, 4).click();
    await expect(playerAt(page, 4, 4)).toBeVisible();
    await expect(yokaiAt(page, 'kasa', 6, 2)).toBeVisible();
    await waitButton.click();
    await expect(status).toHaveText('残り 9 手');

    // 4手目: 傘の真下へ入って見覚える。傘に気づかれる
    await page.keyboard.press('w');
    await expect(playerAt(page, 4, 3)).toBeVisible();
    await expect(yokaiAt(page, 'kasa', 4, 2)).toHaveAttribute('data-alerted', 'true');
    await expect(score).toHaveText('100');
    await expect(memorized).toHaveText(['傘']);

    // 5〜6手: 東へ逃げながら、目と狐を続けて見覚える
    await page.keyboard.press('d');
    await expect(yokaiAt(page, 'me', 5, 2)).toHaveAttribute('data-alerted', 'true');
    await expect(score).toHaveText('220');
    await page.keyboard.press('ArrowRight');
    await expect(playerAt(page, 6, 3)).toBeVisible();
    await expect(yokaiAt(page, 'kitsune', 6, 2)).toHaveAttribute('data-alerted', 'true');
    await expect(score).toHaveText('350');
    await expect(memorized).toHaveText(['傘', '目', '狐']);

    // 7〜12手: 行列の後ろへ回って、最後に戻ってきた傘をもう一度
    for (const key of ['s', 'w', 'w', 'a', 'a', 's']) {
      await page.keyboard.press(key);
    }

    await expect(status).toHaveText('12手、生き延びた。');
    await expect(page.locator('[data-status="survived"]')).toBeVisible();
    await expect(playerAt(page, 4, 3)).toBeVisible();
    await expect(yokaiAt(page, 'oni', 6, 4)).toBeVisible();
    await expect(score).toHaveText('410');
    await expect(waitButton).toBeDisabled();

    // 判定用のログ: 12手番ぶんが localStorage に残る
    const logs = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]'), PLAY_LOG_KEY);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ status: 'survived', score: 410 });
    expect(logs[0].turns).toHaveLength(12);
    expect(logs[0].turns[3]).toEqual({ step: 4, action: 'up', safeMoves: 5, memorizeMoves: 1, sighted: ['kasa'] });
    expect(errors).toEqual([]);
  });

  test('見つかったあと、「もう一度」でやり直せる', async ({ page }) => {
    await page.goto('/hyakki-akatsuki?e2e=1');
    const status = page.getByRole('status');
    const waitButton = page.getByRole('button', { name: 'どっこいしょ' });

    // その場で2手待つと、鬼の斜めの隣になって見つかる
    await waitButton.click();
    await waitButton.click();
    await expect(status).toHaveText('見つかった。');
    await expect(page.locator('[data-status="caught"]')).toBeVisible();

    await page.getByRole('button', { name: 'もう一度' }).click();

    await expect(status).toHaveText('残り 12 手');
    await expect(playerAt(page, 3, 3)).toBeVisible();
    await expect(yokaiAt(page, 'oni', 6, 2)).toBeVisible();
    await expect(waitButton).toBeEnabled();
  });
});
