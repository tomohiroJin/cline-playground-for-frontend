// e2e/ashen-rampart/stripe-photos.spec.ts
/**
 * E2E: 赤い斜線を直した盤面の撮影（画面の寸法の設計書 §3.5.1・§7.3 の 1b・計画 Task 4b Step 8）
 *
 * 本人に見せる画像を作るだけ。ASHEN_LAYOUT_OUT が要る。
 * 「薄く」の (b) は製品に入れず、撮るときだけ定数を書き換えたビルドで ASHEN_STRIPE_VARIANT=b として撮る。
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { advanceTicks, DECK_20_GENERIC, screenshotPath, startExpedition, waitForCardInHand } from './layout-helpers';

test.skip(true, 'Task 4c で説明の行（参照する testid stripe-legend）を消した。段階3 でステージも変わった（撮り直さない）。Task 4b の画像の作り方の記録として残す');
test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

/** 層1 が涸れ沢（射程持ちがいて斜線が出る）になるシード。mesh-photos.spec.ts と同じ */
const DRY_CREEK_SEED = '1';
const VARIANT = process.env.ASHEN_STRIPE_VARIANT ?? 'a';
/** 射程の届く経路外セル（enemyReachCells の先頭。全暫定ステージで (0,1)） */
const REACH_CELL = 'cell-0-1';

/** 盤面と、その下の枠（説明の行・能力表示）を含む矩形で撮る */
const shootBoardAndSlot = async (page: Page, file: string): Promise<void> => {
  const target = screenshotPath(`2026-09-29-ashen-rampart-iteration7-screen-layout-${file}.png`);
  if (!target) return;
  const board = await page.getByTestId('board-wrapper').boundingBox();
  const slot = await page.getByTestId('board-info-slot').boundingBox();
  if (!board || !slot) throw new Error('盤面か枠が無い');
  // boundingBox はビューポート基準。札を押すとページがスクロールしうるので、ページ全体の座標に直して撮る
  const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  const left = Math.min(board.x, slot.x) + scroll.x;
  const top = Math.min(board.y, slot.y) + scroll.y;
  const right = Math.max(board.x + board.width, slot.x + slot.width) + scroll.x;
  const bottom = Math.max(board.y + board.height, slot.y + slot.height) + scroll.y;
  await page.screenshot({ path: target, fullPage: true, clip: { x: left, y: top, width: right - left, height: bottom - top } });
};

const ballista = (page: Page): Locator =>
  page.getByRole('group', { name: '手札' }).getByRole('button', { name: /弩砲 コスト/ }).first();

test('弩砲を選んだ盤面と説明の行、射程内に置いた弩砲の能力表示を撮る', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startExpedition(page, { deck: DECK_20_GENERIC, seed: DRY_CREEK_SEED, installClock: true });
  expect(await waitForCardInHand(page, '弩砲', 30)).toBe(true);

  await ballista(page).click();
  await expect(page.getByTestId('stripe-legend')).toBeVisible();
  await shootBoardAndSlot(page, `stripe-guard-${VARIANT}`);
  if (VARIANT !== 'a') return;

  // 射程内の経路外に弩砲を置く（置くと選択は外れる）
  await page.getByTestId(REACH_CELL).click();
  await advanceTicks(page, 2);
  await expect(page.getByTestId('stripe-legend')).toHaveCount(0);
  // 札を選ばずに置いた弩砲をタップして能力表示を開く
  await page.getByTestId(REACH_CELL).click();
  await advanceTicks(page, 1);
  await expect(page.getByTestId('enemy-reach-chip')).toBeVisible();
  await shootBoardAndSlot(page, 'stripe-inspect');
});
