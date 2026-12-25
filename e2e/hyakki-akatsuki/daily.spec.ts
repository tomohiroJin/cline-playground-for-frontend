/**
 * 百鬼うつし・暁 E2E: 日替わりの「今夜の盤面」と暦
 *
 * 今夜の盤面は日付から決まる（番号は年月日を並べた8桁）。日付は ?date= で固定する。
 * 2027-01-01 は庚辰の日で、節気で数えた月（11月）の百鬼夜行日に当たるので「大行列」（亥の刻の行列が5体）になる。
 * 2026-12-25 は癸酉の日で、ふだんの行列（4体）。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const DAILY_KEY = 'hyakki-akatsuki:v1:daily';
const urlOf = (date: string): string => `/hyakki-akatsuki?e2e=1&date=${date}`;

const yokaiOnBoard = (page: Page): Promise<string[]> =>
  page.locator('[data-piece="yokai"]').evaluateAll((pieces) => pieces.map((piece) => piece.getAttribute('data-yokai') ?? ''));

/** 待ち続けて、亥の刻に出てくる妖怪を集める。見つかるか、刻が終わるまで */
const waitThroughHour = async (page: Page): Promise<ReadonlySet<string>> => {
  const seen = new Set<string>(await yokaiOnBoard(page));
  const waitButton = page.getByRole('button', { name: 'どっこいしょ' });
  for (let turn = 0; turn < 12; turn += 1) {
    if (!(await waitButton.isEnabled())) break;
    await waitButton.click();
    (await yokaiOnBoard(page)).forEach((yokai) => seen.add(yokai));
  }
  return seen;
};

test.describe('百鬼うつし・暁 - 日替わりと暦', () => {
  test('百鬼夜行日（2027-01-01）は大行列になり、暦に印が付き、夜が終わると記録が残る', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(urlOf('2027-01-01'));

    // 導入のあいだも、今夜の日付と大行列であることが分かる
    const tonight = page.getByTestId('tonight');
    await expect(tonight).toHaveAttribute('data-date', '2027-01-01');
    await expect(tonight).toHaveAttribute('data-scale', 'grand');
    await expect(tonight).toContainText('庚辰の日');
    await expect(tonight).toContainText('百鬼夜行日 ― 大行列');

    // 暦: 2027年1月の百鬼夜行日は 1日・13日・25日。今夜は1日
    await page.getByRole('button', { name: '暦' }).click();
    const koyomi = page.getByRole('region', { name: '暦' });
    await expect(koyomi).toContainText('2027年1月');
    await expect(koyomi).toContainText('百鬼夜行日に当たる（一説）');
    expect(await koyomi.locator('[data-yagyo="true"]').evaluateAll((days) => days.map((day) => day.getAttribute('data-day')))).toEqual([
      '1',
      '13',
      '25',
    ]);
    await expect(koyomi.locator('[data-today="true"]')).toHaveAttribute('data-day', '1');
    await expect(page.getByTestId('koyomi-next')).toHaveText('1月13日');
    await page.getByRole('button', { name: '暦' }).click();
    await expect(koyomi).toHaveCount(0);

    await page.getByRole('button', { name: '辻へ出る' }).click();
    await expect(page.getByTestId('seed')).toHaveText('20270101');

    // 亥の刻の行列に、ふだんは子の刻から出る輪が混じる（大行列の1体）
    const seen = await waitThroughHour(page);
    expect([...seen]).toContain('wa');

    // 待ち続けると見つかって夜が終わり、今夜の記録が残る
    await expect(page.locator('[data-status]')).toHaveAttribute('data-status', 'caught');
    await expect(page.getByTestId('score')).toHaveText('0');
    await expect(page.getByTestId('tonight-score')).toHaveText('0');
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), DAILY_KEY)).toEqual({
      '2027-01-01': { score: 0, result: 'caught' },
    });

    // 開き直しても、同じ盤面と、今夜の記録が出る。暦の今夜のマスにも得点が出る
    await page.reload();
    await expect(page.getByTestId('tonight-score')).toHaveText('0');
    await page.getByRole('button', { name: '暦' }).click();
    await expect(page.locator('[data-day="1"]').getByTestId('koyomi-score')).toHaveText('0');
    await expect(page.getByTestId('koyomi-score')).toHaveCount(1);
    await page.getByRole('button', { name: '暦' }).click();
    await page.getByRole('button', { name: '辻へ出る' }).click();
    await expect(page.getByTestId('seed')).toHaveText('20270101');

    expect(errors).toEqual([]);
  });

  test('ふつうの日（2026-12-25）はふだんの行列で、「別の盤面」は稽古の盤面になり、「今夜へ」で戻れる', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(urlOf('2026-12-25'));
    await page.getByRole('button', { name: '辻へ出る' }).click();

    const tonight = page.getByTestId('tonight');
    const seed = page.getByTestId('seed');
    await expect(tonight).toHaveAttribute('data-scale', 'usual');
    await expect(tonight).toHaveAttribute('data-mode', 'tonight');
    await expect(tonight).toContainText('癸酉の日');
    await expect(tonight).not.toContainText('大行列');
    await expect(seed).toHaveText('20261225');

    // 暦: 2026年12月の今夜は25日。次の百鬼夜行日は年が明けた1月1日
    await page.getByRole('button', { name: '暦' }).click();
    await expect(page.locator('[data-today="true"]')).toHaveAttribute('data-day', '25');
    await expect(page.getByTestId('koyomi-next')).toHaveText('1月1日');
    await page.getByRole('button', { name: '暦' }).click();

    // 亥の刻に輪は出ない
    const seen = await waitThroughHour(page);
    expect([...seen]).not.toContain('wa');

    // 別の盤面は、日付と関わりのない稽古の盤面。結果は今夜の記録に残さない
    await page.getByRole('button', { name: '別の盤面' }).click();
    await expect(seed).toHaveText('261226');
    await expect(tonight).toHaveAttribute('data-mode', 'practice');
    await expect(tonight).toContainText('稽古の盤面');

    await page.getByRole('button', { name: '今夜へ' }).click();
    await expect(seed).toHaveText('20261225');
    await expect(tonight).toHaveAttribute('data-mode', 'tonight');
    await expect(page.getByRole('status')).toHaveText('残り 12 手');
    await expect(page.getByRole('button', { name: '今夜へ' })).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
