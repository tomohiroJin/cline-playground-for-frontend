/**
 * E2E: スマートフォンの幅で、見出しが共通のホームボタンに隠れず、画面の上にも切れないことの確認
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { AqsHelper } from '../helpers/aqs-helper';

const SCREENS = [
  { name: '縦 375×667', width: 375, height: 667 },
  { name: '縦 320×568', width: 320, height: 568 },
  { name: '横 568×320', width: 568, height: 320 },
  { name: '横 667×375', width: 667, height: 375 },
];

/** 見出しの文字が画面の中にあり、ホームボタンと重ならない */
const expectClearHeading = async (page: Page, heading: Locator) => {
  await expect(heading).toBeVisible();
  // すごろくの盤が横へ滑る動きと、画面の切り替わりの動きが終わるのを待つ
  await page.waitForTimeout(1000);
  const home = (await page.getByRole('button', { name: 'ホームに戻る' }).boundingBox())!;
  const text = (await heading.boundingBox())!;
  expect(text.y, '見出しが画面の上に切れない').toBeGreaterThanOrEqual(0);
  const overlaps = text.x < home.x + home.width && text.x + text.width > home.x
    && text.y < home.y + home.height && text.y + text.height > home.y;
  expect(overlaps, '見出しがホームボタンに重ならない').toBe(false);
};

const scrollToBottom = (page: Page) => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

for (const { name, width, height } of SCREENS) {
  test.describe(name, () => {
    let aqs: AqsHelper;
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height });
      aqs = new AqsHelper(page);
      await aqs.navigateToGame();
    });

    test('スプリントのクイズは、1問目も2問目も見出しから見える', async ({ page }) => {
      await scrollToBottom(page);
      await aqs.startGame();
      await aqs.waitForQuizScreen();
      const heading = page.getByText('Sprint 1/3');
      await expectClearHeading(page, heading);

      await aqs.answerAnyOption();
      await page.getByRole('button', { name: /Next/ }).click();
      await expect(page.getByText('2/7')).toBeVisible();
      await expectClearHeading(page, heading);
    });

    test('勉強会・デイリー・チャレンジも見出しから見える', async ({ page }) => {
      await aqs.startStudySession();
      await expectClearHeading(page, page.getByText('STUDY MODE'));

      await page.reload();
      await aqs.goToDailyQuiz();
      await expectClearHeading(page, page.getByText('DAILY QUIZ'));
      await aqs.answerAnyOption();
      await scrollToBottom(page);
      await page.getByRole('button', { name: /次の問題へ/ }).click();
      await expectClearHeading(page, page.getByText('DAILY QUIZ'));

      await page.reload();
      await page.getByRole('button', { name: 'Challenge' }).click();
      await expectClearHeading(page, page.getByText('チャレンジモード'));
    });
  });
}
