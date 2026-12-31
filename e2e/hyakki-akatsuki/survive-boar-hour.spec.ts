/**
 * 百鬼うつし・暁 E2E: 亥の刻（行列4体）を、シードを固定して、決まった入力列で遊ぶ
 *
 * 盤面は ?seed= の番号から決まり、1手の結果に乱数を使わないので、同じ入力列からはいつも同じ結果になる。
 * 番号 20261225 の盤面: 道筋は T字（右端の3行目から入り、門の前で北へ折れ、塀に沿って右端へ戻る）。
 * 出発の時差は 鬼 0・傘 2・目 3・狐 6。亥の刻だけなら、御札を使わない最善は 410 点。
 * 今夜の最善点（四刻の通し）は 2310 点（four-hours.spec.ts）。
 * 位置は、各マスの data-x・data-y と、駒の data-piece・data-yokai で確かめる。
 */
import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const PLAY_LOG_KEY = 'hyakki-akatsuki:v1:play-log';
const SEED = 20261225;
const GAME_URL = `/hyakki-akatsuki?e2e=1&seed=${SEED}`;

const cellAt = (page: Page, x: number, y: number): Locator => page.locator(`[data-x="${x}"][data-y="${y}"]`);

const playerAt = (page: Page, x: number, y: number): Locator => cellAt(page, x, y).locator('[data-piece="player"]');

const yokaiAt = (page: Page, yokai: string, x: number, y: number): Locator =>
  cellAt(page, x, y).locator(`[data-piece="yokai"][data-yokai="${yokai}"]`);

const rangeKeys = (page: Page, yokai: string): Promise<string[]> =>
  page
    .locator(`[data-range="${yokai}"]`)
    .evaluateAll((cells) => cells.map((cell) => `${cell.getAttribute('data-x')},${cell.getAttribute('data-y')}`).sort());

test.describe('百鬼うつし・暁 - 亥の刻（シード固定）', () => {
  test('決まった入力列で、傘・目・狐を見覚えて亥の刻の12手を生き延び、410 点で子の刻へ進める', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();

    const status = page.getByRole('status');
    const score = page.getByTestId('score');
    const memorized = page.getByRole('list', { name: '見覚えた妖怪' }).getByRole('listitem');
    const waitButton = page.getByRole('button', { name: 'どっこいしょ' });

    // 最初の配置: 7×7 の盤面、プレイヤーは中央、先頭の鬼だけが右端の3行目にいる
    await expect(page.getByTestId('seed')).toHaveText(String(SEED));
    await expect(page.locator('[data-x][data-y]')).toHaveCount(49);
    await expect(playerAt(page, 3, 3)).toBeVisible();
    await expect(yokaiAt(page, 'oni', 6, 3)).toBeVisible();
    await expect(page.locator('[data-piece="yokai"]')).toHaveCount(1);
    await expect(cellAt(page, 5, 3)).toHaveAttribute('data-danger', 'next');
    await expect(status).toHaveText('残り 12 手');
    await expect(score).toHaveText('0');
    await expect(page.getByTestId('best-score')).toHaveCount(0);

    // 札にマウスを乗せると、その妖怪が次の手で危険にするマスを囲む
    await yokaiAt(page, 'oni', 6, 3).hover();
    expect(await rangeKeys(page, 'oni')).toEqual(['4,2', '4,3', '4,4', '5,2', '5,3', '5,4', '6,2', '6,3', '6,4']);
    await page.mouse.move(0, 0);
    await expect(page.locator('[data-range]')).toHaveCount(0);

    // 1〜3手: 鬼の通る行から南へ外れる（矢印キー、WASD、タップ）
    await page.keyboard.press('ArrowDown');
    await expect(playerAt(page, 3, 4)).toBeVisible();
    await page.keyboard.press('s');
    await expect(yokaiAt(page, 'kasa', 6, 3)).toBeVisible();
    await cellAt(page, 4, 5).click();
    await expect(playerAt(page, 4, 5)).toBeVisible();
    await expect(status).toHaveText('残り 9 手');

    // 4手目: 傘の真下へ入って見覚える。傘に気づかれる
    await page.keyboard.press('w');
    await expect(playerAt(page, 4, 4)).toBeVisible();
    await expect(yokaiAt(page, 'kasa', 4, 3)).toHaveAttribute('data-alerted', 'true');
    await expect(score).toHaveText('100');
    await expect(memorized).toHaveText(['傘']);

    // 5〜6手: その場で待つと、後ろの目が真上に来て、続けて見覚える
    await waitButton.click();
    await expect(yokaiAt(page, 'me', 4, 3)).toHaveAttribute('data-alerted', 'true');
    await expect(score).toHaveText('220');
    await waitButton.click();
    await expect(status).toHaveText('残り 6 手');

    // 7手目: 東へ動いて、入ってきた狐を見覚える
    await page.keyboard.press('d');
    await expect(yokaiAt(page, 'kitsune', 5, 3)).toHaveAttribute('data-alerted', 'true');
    await expect(score).toHaveText('320');
    await expect(memorized).toHaveText(['傘', '目', '狐']);

    // 8〜12手: 右端を北へ上がり、塀に沿って戻ってくる傘と目をもう一度
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(score).toHaveText('330');
    await waitButton.click();
    await expect(score).toHaveText('360');
    await page.keyboard.press('ArrowUp');

    // 亥の刻を生き延びた。夜は続くので、今夜の最善点はまだ出ない
    await expect(status).toHaveText('亥の刻、12手を生き延びた。');
    await expect(page.locator('[data-status="hour-cleared"][data-hour="boar"]')).toBeAttached();
    await expect(playerAt(page, 6, 1)).toBeVisible();
    await expect(score).toHaveText('410');
    await expect(page.getByTestId('best-score')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '子の刻へ' })).toBeVisible();
    await expect(waitButton).toBeDisabled();

    // 判定用のログ: 盤面の番号と、12手番ぶんが localStorage に残る
    const logs = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]'), PLAY_LOG_KEY);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ seed: SEED, status: 'playing', score: 410 });
    expect(logs[0].turns).toHaveLength(12);
    expect(logs[0].turns[3]).toMatchObject({ hour: 'boar', step: 4, action: 'up', sighted: ['kasa'] });
    expect(errors).toEqual([]);
  });

  test('見つかったあと、最善点が表示され、「もう一度」で同じ盤面をやり直せる', async ({ page }) => {
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();
    const status = page.getByRole('status');
    const waitButton = page.getByRole('button', { name: 'どっこいしょ' });

    // その場で2手待つと、鬼が隣の列まで来る。1度目は襟の守りが身代わりになり、3手目で見つかる
    await waitButton.click();
    await waitButton.click();
    await expect(page.getByTestId('guarded')).toHaveText('襟の守りが身代わりになった。');
    await expect(page.getByTestId('collar')).toHaveText('0');
    await expect(status).toHaveText('残り 10 手');
    await waitButton.click();
    await expect(status).toHaveText('見つかった。');
    await expect(page.locator('[data-status="caught"]')).toBeAttached();
    // 見つけた妖怪（鬼）の一言と、結びの1行
    await expect(page.getByTestId('caught-line')).toHaveText('青いものが、ふり返った。その夜の話は、ここで途切れる。');
    // 今夜の最善点（四刻の通し）は、終わってから数えるので、少し待つ
    await expect(page.getByTestId('best-score')).toHaveText('今夜の最善点 2310 点。あなたは 0 点（0%）', { timeout: 30_000 });

    await page.getByRole('button', { name: 'もう一度', exact: true }).click();

    await expect(status).toHaveText('残り 12 手');
    await expect(page.getByTestId('seed')).toHaveText(String(SEED));
    await expect(playerAt(page, 3, 3)).toBeVisible();
    await expect(yokaiAt(page, 'oni', 6, 3)).toBeVisible();
    await expect(waitButton).toBeEnabled();
  });

  test('新しい種を3体見覚えると酔ったふりの歌をもらい、歌いながらなら危険マスに入っても続く', async ({ page }) => {
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();
    const status = page.getByRole('status');
    const waitButton = page.getByRole('button', { name: 'どっこいしょ' });
    const songButton = page.getByRole('button', { name: /酔ったふりの歌/ });
    const song = page.getByTestId('song');
    await expect(status).toHaveText('残り 12 手');
    await expect(page.getByTestId('collar')).toHaveText('1');
    await expect(song).toHaveText('0');
    await expect(songButton).toBeDisabled();

    // 7手で 傘・目・狐 を見覚える（1つ目のテストと同じ手順）
    const steps = ['s', 's', 'd', 'w', 'wait', 'wait', 'd'];
    for (const [index, step] of steps.entries()) {
      await (step === 'wait' ? waitButton.click() : page.keyboard.press(step));
      await expect(status).toHaveText(`残り ${11 - index} 手`);
    }
    await expect(song).toHaveText('1');
    await expect(playerAt(page, 5, 4)).toBeVisible();
    // 真上の (5,3) は、狐が来て次の手で危険になるマス
    await expect(cellAt(page, 5, 3)).toHaveAttribute('data-danger', 'next');

    // 歌を構えると、冒頭の「カタシハヤ」だけが出る
    await songButton.click();
    await expect(songButton).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('song-chant')).toContainText('カタシハヤ');

    // 歌いながら危険マスへ入る: 見つからず、襟の守りも減らず、隣の狐をもう一度見覚える
    await page.keyboard.press('ArrowUp');
    await expect(playerAt(page, 5, 3)).toBeVisible();
    await expect(status).toHaveText('残り 4 手');
    await expect(page.locator('[data-status="playing"]')).toBeAttached();
    await expect(page.getByTestId('collar')).toHaveText('1');
    await expect(song).toHaveText('0');
    await expect(page.getByTestId('score')).toHaveText('350');
    await expect(songButton).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('song-chant')).toHaveCount(0);

    const logs = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]'), PLAY_LOG_KEY);
    expect(logs[0].turns[7]).toMatchObject({ step: 8, action: 'up', song: true });
  });

  test('「別の盤面」で、次の番号の盤面に替わる', async ({ page }) => {
    await page.goto(GAME_URL);
    await page.getByRole('button', { name: '辻へ出る' }).click();

    await page.getByRole('button', { name: '別の盤面' }).click();

    await expect(page.getByTestId('seed')).toHaveText(String(SEED + 1));
    await expect(page.getByRole('status')).toHaveText('残り 12 手');
    await expect(page.locator('[data-piece="player"]')).toHaveCount(1);
  });
});
