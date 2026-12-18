// e2e/ashen-rampart/release-readiness.spec.ts
/**
 * E2E: 完成版の通し（完成版仕上げ計画 Task 5・設計書 §4・§5）
 *
 * 1. ?seed= で開始 → 遠征を最後まで進める → 結果画面で見出しと「デッキを組み直す」が
 *    メモ入力なしで即時に見える → 押すと構築画面に戻り、もう一度「この構成で始める」が押せる
 * 2. 構築・戦闘・結果の各画面の innerText に、遊ぶ人に見せない語（判定・シード・記録をコピー・
 *    反復・振り返りを記録）が含まれない
 *
 * 遠征の進め方は screen-layout.spec.ts に倣う（page.clock で止め、無配置のまま敗北まで早送りする）
 */
import { test, expect, type Page } from '@playwright/test';
import { advanceTicks, ashenRampartPath, NOTICE_STORAGE_KEY, startExpedition, WIDEST_HAND_SEED } from './layout-helpers';

/** 無配置の敗北まで進める tick（screen-layout.spec.ts と同じ） */
const IDLE_DEFEAT_TICKS = 1_300;

/** 遊ぶ人の画面に出してはいけない語（内部の開発・測定の用語） */
const FORBIDDEN_WORDS = ['判定', 'シード', '記録をコピー', '反復', '振り返りを記録'] as const;

const RESULT_HEADING = /遠征を踏破した|遠征は層\d で潰えた/;

const expectNoForbiddenWords = async (page: Page, screen: string): Promise<void> => {
  const text = await page.evaluate(() => document.body.innerText);
  expect(text.length, `${screen}: 画面に文字が出ている`).toBeGreaterThan(0);
  for (const word of FORBIDDEN_WORDS) {
    expect(text.includes(word), `${screen} に禁止語「${word}」が含まれる`).toBe(false);
  }
};

test.describe('完成版の通し', () => {
  test('?seed= で開始し、遠征を終えるとメモ入力なしで結果が出て、組み直してもう一度始められる', async ({ page }) => {
    await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
    await advanceTicks(page, IDLE_DEFEAT_TICKS);
    await page.getByRole('button', { name: '遠征の結果へ' }).click();

    // 結果はすぐ出る（メモ欄・記録ボタン・関門は無い）
    await expect(page.getByRole('heading', { name: RESULT_HEADING })).toBeVisible();
    const rebuild = page.getByRole('button', { name: 'デッキを組み直す' });
    await expect(rebuild).toBeVisible();
    await expect(page.getByRole('button', { name: '説明をもう一度見る' })).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /記録/ })).toHaveCount(0);

    await rebuild.click();
    await expect(page.getByRole('heading', { name: 'デッキを組む' })).toBeVisible();
    await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
    await expect(page.getByRole('button', { name: 'この構成で始める' })).toBeEnabled();
  });

  test('構築・戦闘・結果の各画面に禁止語が出ない', async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, 'true');
      localStorage.removeItem('ashen-rampart:play-log-v10');
      localStorage.removeItem('ashen-rampart:briefing-seen-v2');
    }, NOTICE_STORAGE_KEY);
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.goto(ashenRampartPath(WIDEST_HAND_SEED), { waitUntil: 'domcontentloaded', timeout: 90_000 });
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1_000);

    // 構築（?seed= を付けても画面にシードは出ない）
    const preset = page.getByRole('button', { name: /速攻型 を読み込む/ });
    await expect(preset).toBeVisible({ timeout: 30_000 });
    await preset.click();
    await expect(page.getByTestId('route-preview')).toBeVisible();
    await expectNoForbiddenWords(page, '構築画面');

    // 開始の説明
    await page.getByRole('button', { name: 'この構成で始める' }).click();
    await expectNoForbiddenWords(page, '開始の説明');

    // 戦闘
    await page.getByRole('button', { name: '開始' }).click();
    await expect(page.getByTestId('board-wrapper')).toBeVisible();
    await expectNoForbiddenWords(page, '戦闘画面');

    // 結果
    await advanceTicks(page, IDLE_DEFEAT_TICKS);
    await page.getByRole('button', { name: '遠征の結果へ' }).click();
    await expect(page.getByRole('heading', { name: RESULT_HEADING })).toBeVisible();
    await expectNoForbiddenWords(page, '結果画面');
  });
});
