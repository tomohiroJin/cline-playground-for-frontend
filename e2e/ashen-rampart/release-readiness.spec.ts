// e2e/ashen-rampart/release-readiness.spec.ts
/**
 * E2E: 完成版の通し（完成版仕上げ計画 Task 5・設計書 §4・§5）
 *
 * 1. ?seed= で開始 → 遠征を最後まで進める → 結果画面で見出しと「新しい敵に挑む」が
 *    メモ入力なしで即時に見える → 押すと構築画面に戻り、もう一度「この構成で始める」が押せる
 * 2. 構築・戦闘・結果の各画面の innerText に、遊ぶ人に見せない語（判定・シード・記録をコピー・
 *    反復・振り返りを記録）が含まれない
 *
 * 遠征の進め方は screen-layout.spec.ts に倣う（page.clock で止め、無配置のまま敗北まで早送りする）
 */
import { test, expect, type Page } from '@playwright/test';
import {
  advanceTicks,
  ashenRampartPath,
  expectClickable,
  expectEachFullyVisible,
  expectFullyVisible,
  NOTICE_STORAGE_KEY,
  screenshotPath,
  startExpedition,
  WIDEST_HAND_SEED,
} from './layout-helpers';

/** 無配置の敗北まで進める tick（screen-layout.spec.ts と同じ） */
const IDLE_DEFEAT_TICKS = 1_300;

/** 「危険」が出るまで無配置で進める刻みと上限（上限は無配置の敗北 1,300 tick より手前で止まる） */
const DANGER_SEARCH_STEP_TICKS = 25;
const DANGER_SEARCH_STEPS = 48;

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
    const rebuild = page.getByRole('button', { name: '新しい敵に挑む' });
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

    // 地図と初手を見る時間と、詳しい説明
    await page.getByRole('button', { name: 'この構成で始める' }).click();
    await expect(page.getByRole('button', { name: '開始' })).toBeVisible();
    await expectNoForbiddenWords(page, '地図と初手を見る時間');
    await page.getByRole('button', { name: '説明', exact: true }).click();
    await expectNoForbiddenWords(page, '詳しい説明');
    await page.getByRole('button', { name: '閉じる' }).click();

    // 戦闘
    await page.getByRole('button', { name: '開始' }).click();
    await expect(page.getByTestId('board-wrapper')).toBeVisible();
    await expectNoForbiddenWords(page, '戦闘画面');

    // 結果
    await advanceTicks(page, IDLE_DEFEAT_TICKS);
    await page.getByRole('button', { name: '遠征の結果へ' }).click();
    await expect(page.getByRole('heading', { name: RESULT_HEADING })).toBeVisible();
    await expectNoForbiddenWords(page, '結果画面');
    await page.getByRole('button', { name: '同じ敵に組み直して挑む' }).click();
    await expect(page.getByRole('heading', { name: 'デッキを組む' })).toBeVisible();
    await expectNoForbiddenWords(page, '再戦の構築画面');
  });
});

test.describe('遠征を途中でやめる（Issue #219 候補3）', () => {
  test('一時停止 → やめる → 確認で、結果画面を経ずに構築へ戻り、もう一度始められる', async ({ page }) => {
    await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
    // 進行中は入口を出さない（誤って押せない）
    await expect(page.getByRole('button', { name: 'やめる', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: '一時停止' }).click();
    await page.getByRole('button', { name: 'やめる', exact: true }).click();

    // 確認は盤面の上に重なり、2つのボタンがどちらも画面の中で押せる
    const dialog = page.getByRole('alertdialog', { name: '遠征をやめる確認' });
    await expect(dialog).toBeVisible();
    await expectFullyVisible(page, dialog.getByRole('button', { name: '遠征をやめる' }));
    await expectFullyVisible(page, dialog.getByRole('button', { name: '続ける' }));
    await expectNoForbiddenWords(page, 'やめる確認');

    // 「続ける」で戻れる
    await dialog.getByRole('button', { name: '続ける' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: '再開' })).toBeVisible();

    await page.getByRole('button', { name: 'やめる', exact: true }).click();
    await dialog.getByRole('button', { name: '遠征をやめる' }).click();

    await expect(page.getByRole('heading', { name: 'デッキを組む' })).toBeVisible();
    await expect(page.getByRole('heading', { name: RESULT_HEADING })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'この構成で始める' })).toBeEnabled();

    // 放棄は画面に出ない記録に残る
    const log = await page.evaluate(() => localStorage.getItem('ashen-rampart:play-log-v10') ?? '');
    expect(log).toContain('expedition_abandoned');
  });

  for (const viewport of [
    { width: 360, height: 740 },
    { width: 1024, height: 720 },
  ]) {
    test(`${viewport.width}×${viewport.height}: 危険の表示中に一時停止しても、上の帯のライフの欄が切れず、やめるが押せる`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });

      // 無配置で進め、「危険」が出るまで待つ（帯が最も幅を取る状態）
      const danger = page.getByTestId('danger-slot');
      for (let i = 0; i < DANGER_SEARCH_STEPS && (await danger.textContent()) !== '危険'; i += 1) {
        await advanceTicks(page, DANGER_SEARCH_STEP_TICKS);
      }
      await expect(danger).toHaveText('危険');
      await expect(page.getByRole('button', { name: '一時停止' })).toBeVisible();

      const pauseButton = page.getByRole('button', { name: '一時停止' });
      const pauseBox = await pauseButton.boundingBox();
      await pauseButton.click();

      await expect(danger).toHaveText('危険');
      // 「再開」は押した「一時停止」の中心にある（続けて押しても「やめる」に当たらない）
      const resumeBox = await page.getByRole('button', { name: '再開' }).boundingBox();
      const pauseCenterX = (pauseBox?.x ?? 0) + (pauseBox?.width ?? 0) / 2;
      expect(resumeBox, '再開ボタンの位置が取れる').not.toBeNull();
      expect(pauseCenterX).toBeGreaterThan(resumeBox?.x ?? Infinity);
      expect(pauseCenterX).toBeLessThan((resumeBox?.x ?? 0) + (resumeBox?.width ?? 0));
      await expectFullyVisible(page, page.getByRole('button', { name: '再開' }));
      await expectFullyVisible(page, page.getByRole('button', { name: 'やめる', exact: true }));
      await expectClickable(page.getByRole('button', { name: 'やめる', exact: true }));
      const lifeCell = await page
        .locator('[data-testid="battle-top-band"] > [data-slot="life"]')
        .evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
      expect(lifeCell.scrollWidth, 'ライフの欄の中身が省略記号で切れていない').toBeLessThanOrEqual(lifeCell.clientWidth);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, '横スクロールが出ない').toBeLessThanOrEqual(viewport.width);
      const shot = screenshotPath(`quit-paused-${viewport.width}x${viewport.height}.png`);
      if (shot) await page.screenshot({ path: shot });

      // 確認の2つのボタンも、この幅で画面の中にある
      await page.getByRole('button', { name: 'やめる', exact: true }).click();
      const dialog = page.getByRole('alertdialog', { name: '遠征をやめる確認' });
      await expectFullyVisible(page, dialog.getByRole('button', { name: '遠征をやめる' }));
      await expectFullyVisible(page, dialog.getByRole('button', { name: '続ける' }));
      const confirmShot = screenshotPath(`quit-confirm-${viewport.width}x${viewport.height}.png`);
      if (confirmShot) await page.screenshot({ path: confirmShot });
    });
  }
});

test.describe('結果画面の振り返り（Issue #219 候補4）', () => {
  for (const viewport of [
    { width: 360, height: 740 },
    { width: 1280, height: 720 },
  ]) {
    test(`${viewport.width}×${viewport.height}: 遠征の道のりが層ごとに出て、操作のボタンが画面の中にある`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
      await advanceTicks(page, IDLE_DEFEAT_TICKS);
      await page.getByRole('button', { name: '遠征の結果へ' }).click();

      const rows = page.getByRole('list', { name: '遠征の道のり' }).getByRole('listitem');
      await expect(rows).toHaveCount(3);
      await expect(rows.nth(0)).toHaveText(/^層1 .+: 潰えた通した敵: .+\d$/);
      await expect(rows.nth(1)).toHaveText(/^層2 .+: 届かず$/);
      await expect(rows.nth(2)).toHaveText(/^層3 .+: 届かず$/);
      // 無配置なので1体も倒していない
      await expect(page.getByText('倒した敵: 0体')).toBeVisible();
      await expectEachFullyVisible(page, rows);
      await expectFullyVisible(page, page.getByRole('button', { name: '新しい敵に挑む' }));
      await expectFullyVisible(page, page.getByRole('button', { name: '説明をもう一度見る' }));
      await expectNoForbiddenWords(page, '結果画面の振り返り');

      const shot = screenshotPath(`result-summary-${viewport.width}x${viewport.height}.png`);
      if (shot) await page.screenshot({ path: shot });
    });
  }
});
