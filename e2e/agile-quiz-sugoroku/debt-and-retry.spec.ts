/**
 * E2E: 負債の返済の選択に気づけること、結果画面の見出しが1画面に収まること、すぐ再挑戦できること
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { AqsHelper } from '../helpers/aqs-helper';

const SCREENS = [
  { name: 'スマホ 390×844', width: 390, height: 844 },
  { name: 'PC 1280×900', width: 1280, height: 900 },
  { name: '背の低い PC 1366×680', width: 1366, height: 680 },
];

/** 3スプリントのうち2つを終え、負債が 24pt 残っている中断データ */
const SAVE_STATE = {
  version: 1, timestamp: Date.UTC(2026, 0, 1), sprintCount: 3, currentSprint: 2, difficulty: 'normal',
  stats: {
    totalCorrect: 7, totalQuestions: 14, speeds: Array(14).fill(6), debt: 24,
    emergencyCount: 0, emergencySuccess: 0, combo: 0, maxCombo: 3,
  },
  log: [1, 2].map(sprintNumber => ({
    sprintNumber, correctRate: 50, correctCount: 4, totalCount: 7, averageSpeed: 6, debt: 12 * sprintNumber,
    hadEmergency: false, emergencySuccessCount: 0, categoryStats: {},
  })),
  usedQuestions: {}, tagStats: {}, incorrectQuestions: [],
};

/** 要素の全体が、スクロールしなくても画面の中にある */
const expectInScreen = async (page: Page, target: Locator) => {
  await expect(target).toBeVisible();
  const box = (await target.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
};

const resumeWithDebt = async (page: Page, aqs: AqsHelper) => {
  await page.evaluate(state => localStorage.setItem('aqs_save_state', JSON.stringify(state)), SAVE_STATE);
  await page.reload();
  await page.getByRole('button', { name: /続きから/ }).click();
  await page.waitForTimeout(1000);
  expect(await aqs.getCurrentPhase()).toBe('sprintStart');
};

for (const { name, width, height } of SCREENS) {
  test(`${name}: 返済の選択と、結果の見出しがスクロールせずに見える`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    const aqs = new AqsHelper(page);
    await aqs.navigateToGame();
    await resumeWithDebt(page, aqs);
    await expectInScreen(page, page.getByRole('button', { name: /Begin Sprint 3/ }));
    await expectInScreen(page, page.getByRole('button', { name: /負債を返済して始める/ }));
    await expectInScreen(page, page.getByText(/7割の評価/));

    await page.getByRole('button', { name: /負債を返済して始める/ }).click();
    await expect(page.getByText('🧹 返済中')).toBeVisible();
    await aqs.advanceToPhase('result');
    await aqs.waitForResult();
    await expectInScreen(page, page.getByText(/^[SABCD]$/).first());
    await expectInScreen(page, page.getByText('TEAM MATURITY'));
    await expectInScreen(page, page.getByText('🎯 次の目標'));
    await expectInScreen(page, page.getByRole('button', { name: /同じ設定でもう一度/ }));
  });
}

test('結果画面から2回の操作で、同じスプリント数と難易度の1問目に着く', async ({ page }) => {
  const aqs = new AqsHelper(page);
  await aqs.navigateToGame();
  await aqs.resetGameState();
  await aqs.startGame({ sprints: 1, difficulty: 'Easy' });
  await aqs.advanceToPhase('result');
  await aqs.waitForResult();

  await page.getByRole('button', { name: /同じ設定でもう一度/ }).click();
  await page.getByRole('button', { name: /Begin Sprint 1/ }).click();
  await expect(page.getByText('Sprint 1/1')).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(/^(20|19|18)$/);
});

test('間違えた問題だけを、結果画面から復習できる', async ({ page }) => {
  const aqs = new AqsHelper(page);
  await aqs.navigateToGame();
  await aqs.resetGameState();
  await aqs.startGame({ sprints: 1 });
  await aqs.advanceToPhase('result');
  await aqs.waitForResult();
  const review = page.getByRole('button', { name: /間違えた\d+問だけ復習/ });
  const count = (await review.textContent())!.match(/\d+/)![0];
  await review.click();
  await expect(page.getByText(`1 / ${count}`)).toBeVisible();
});
