/**
 * E2E テスト: 背の低い PC 画面とスマホ幅での、戦闘中の操作
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { PrimalPathHelper } from '../helpers/primal-path-helper';

/** 要素の全体が画面の中にあり、ほかの物に隠れずに押せることを確かめる */
async function expectPressable(page: Page, target: Locator): Promise<void> {
  const box = await target.boundingBox();
  const size = page.viewportSize();
  if (!box || !size) throw new Error('要素か画面の大きさを取得できない');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(size.width);
  expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  await target.click({ trial: true, timeout: 3_000 });
}

/** スキルが3つ使える状態で戦闘を始め、一時停止する */
async function pauseInBattle(page: Page): Promise<PrimalPathHelper> {
  const game = new PrimalPathHelper(page);
  await game.seedSave({ tree: { start1: 1, start2: 1, start3: 1 } });
  await game.navigateToGame();
  await game.startRunAndReachBattle();
  await page.keyboard.press('p');
  await expect(page.getByText('PAUSED')).toBeVisible();
  return game;
}

for (const viewport of [{ width: 1366, height: 680 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test('速度・一時停止・降伏・スキルのボタンが画面内にあり、押せる', async ({ page }) => {
      await pauseInBattle(page);

      for (const name of ['×0.5', '×1', '×2', '×4', '×8', '⏸', '降伏']) {
        await expectPressable(page, page.getByRole('button', { name, exact: true }));
      }
      for (const name of [/炎の爆発/, /自然の癒し/, /血の狂乱/]) {
        await expectPressable(page, page.getByRole('button', { name }));
      }
    });
  });
}

test.describe('背の低い画面のタイトル', () => {
  test.use({ viewport: { width: 1366, height: 480 } });

  test('中身が画面より高くても、上端までスクロールで戻れる', async ({ page }) => {
    const game = new PrimalPathHelper(page);
    await game.navigateToGame();

    const top = await page.getByRole('heading', { name: /原始進化録/ }).evaluate((el) => {
      el.scrollIntoView({ block: 'start' });
      return el.getBoundingClientRect().top;
    });

    expect(top).toBeGreaterThanOrEqual(0);
  });
});

test.describe('スマホ幅の戦闘画面', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('ホームボタンが、バイオーム名と速度のボタンに重ならない', async ({ page }) => {
    await pauseInBattle(page);

    const home = await page.getByRole('button', { name: 'ホームに戻る' }).boundingBox();
    if (!home) throw new Error('ホームボタンが無い');
    for (const target of [page.getByText(/Wave 1\/4/), page.getByRole('button', { name: '×0.5' })]) {
      const box = await target.boundingBox();
      if (!box) throw new Error('対象が無い');
      const apart = box.x >= home.x + home.width || box.y >= home.y + home.height;
      expect(apart).toBe(true);
    }
  });
});
