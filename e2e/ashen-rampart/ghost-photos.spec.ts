// e2e/ashen-rampart/ghost-photos.spec.ts
/**
 * E2E: 乗せたマスの影と射程の知らせの撮影（画面の寸法の設計書 §3.5.2・§7.3 の 1c・計画 Task 4c Step 6）
 *
 * 本人に見せる画像を作るだけ。ASHEN_LAYOUT_OUT が要る。
 * スクリーンショットにカーソルは写らないので、乗せた画像には撮る直前にマウスの位置の印（矢印）を
 * ページに足し、撮ったら消す（E2E だけのもので製品には入れない）。
 * 涸れ沢（シード 1 の層1・PLAINS_MAP）の射程は y=1・y=3 の経路外、砦は (8,3)、射程外の経路外は y=0・y=6。
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { DECK_20_GENERIC, escapeRegExp, screenshotPath, startExpedition, waitForCardInHand } from './layout-helpers';

test.skip(true, '段階3 でステージが変わった（撮り直さない）。シード 1 の涸れ沢は PLAINS_MAP ではなくなり、下のセルの前提が成り立たない。過去の撮影の記録として残す');
test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

const DRY_CREEK_SEED = '1';
const SLOT_CELL = 'cell-0-6';
const REACH_CELL = 'cell-0-1';
const FORT_CELL = 'cell-8-3';
const CURSOR_ID = 'e2e-cursor-mark';

interface Rect { left: number; top: number; right: number; bottom: number }

/** 要素の矩形をページ全体の座標で返す（無ければ undefined） */
const pageRectOf = async (locator: Locator): Promise<Rect | undefined> => {
  if ((await locator.count()) === 0) return undefined;
  return locator.first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left + window.scrollX, top: r.top + window.scrollY, right: r.right + window.scrollX, bottom: r.bottom + window.scrollY };
  });
};

/** マウスの位置の印を置く（左上が矢印の先。ページ全体の座標ではなくビューポート座標で fixed に置く） */
const drawCursor = async (page: Page, x: number, y: number): Promise<void> => {
  await page.evaluate(
    ({ id, x: cx, y: cy }) => {
      const mark = document.createElement('div');
      mark.id = id;
      mark.textContent = '➤';
      Object.assign(mark.style, {
        position: 'fixed', left: `${cx}px`, top: `${cy}px`, transform: 'rotate(-135deg) translate(-2px, 0)',
        transformOrigin: '0 0', fontSize: '28px', lineHeight: '1', color: '#ffffff',
        textShadow: '0 0 3px #000, 0 0 3px #000', pointerEvents: 'none', zIndex: '2147483647',
      });
      document.body.appendChild(mark);
    },
    { id: CURSOR_ID, x, y }
  );
};

const removeCursor = (page: Page): Promise<void> =>
  page.evaluate((id) => document.getElementById(id)?.remove(), CURSOR_ID);

/** 盤面・下の枠・知らせを含む範囲を撮る */
const shoot = async (page: Page, file: string): Promise<void> => {
  const target = screenshotPath(`2026-09-29-ashen-rampart-iteration7-screen-layout-${file}.png`);
  if (!target) return;
  const rects = (
    await Promise.all([
      pageRectOf(page.getByTestId('board-wrapper')),
      pageRectOf(page.getByTestId('board-info-slot')),
      pageRectOf(page.getByTestId('placement-reach-hint')),
    ])
  ).filter((r): r is Rect => r !== undefined);
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  await page.screenshot({ path: target, fullPage: true, animations: 'disabled', clip: { x: left, y: top, width: right - left, height: bottom - top } });
};

/** マスの中心にマウスを乗せ、印を描いて撮り、印を消す */
const hoverAndShoot = async (page: Page, cellTestId: string, file: string): Promise<void> => {
  const cell = page.getByTestId(cellTestId);
  await cell.scrollIntoViewIfNeeded();
  const box = await cell.boundingBox();
  if (!box) throw new Error(`${cellTestId} が無い`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await drawCursor(page, x, y);
  await shoot(page, file);
  await removeCursor(page);
};

const cardButton = (page: Page, name: string): Locator =>
  page.getByRole('group', { name: '手札' }).getByRole('button', { name: new RegExp(`${escapeRegExp(name)} コスト`) }).first();

test('影と射程の知らせを、マウスなし・黒い経路外・射程内・砦・魔力炉で撮る', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startExpedition(page, { deck: DECK_20_GENERIC, seed: DRY_CREEK_SEED, installClock: true });
  expect(await waitForCardInHand(page, '弩砲', 30)).toBe(true);
  expect(await waitForCardInHand(page, '魔力炉', 30)).toBe(true);
  const ghost = page.getByTestId('placement-ghost');
  const hint = page.getByTestId('placement-reach-hint');
  const board = page.getByTestId('board-wrapper');

  await cardButton(page, '弩砲').click();
  // (0) マウスは盤面の外
  await page.getByTestId('board-wrapper').scrollIntoViewIfNeeded();
  await page.mouse.move(5, 5);
  await expect(ghost).toHaveCount(0);
  await expect(hint).toHaveCount(0);
  const stripes = await page.$$eval('[data-testid^="cell-"]', (cells) =>
    cells.filter((c) => getComputedStyle(c).backgroundImage.includes('repeating-linear-gradient')).length
  );
  expect(stripes).toBe(0);
  await shoot(page, 'ghost-none');

  // (1) 射程外の黒い経路外
  await expect(page.getByTestId(SLOT_CELL)).toHaveAttribute('data-path', 'false');
  await expect(page.getByTestId(SLOT_CELL)).toHaveAttribute('data-threatened', 'false');
  await page.getByTestId(SLOT_CELL).hover();
  await expect(ghost).toHaveCount(1);
  await expect(hint).toHaveCount(0);
  await hoverAndShoot(page, SLOT_CELL, 'ghost-slot');

  // (2) 射程内のマス。知らせは盤面とビューポートの中
  await page.getByTestId(REACH_CELL).hover();
  await expect(ghost).toHaveCount(1);
  await expect(hint).toHaveCount(1);
  await expect(hint).toBeInViewport({ ratio: 1 });
  const hintBox = await hint.boundingBox();
  const boardBox = await board.boundingBox();
  expect(hintBox && boardBox).toBeTruthy();
  expect(hintBox!.x).toBeGreaterThanOrEqual(boardBox!.x - 0.5);
  expect(hintBox!.x + hintBox!.width).toBeLessThanOrEqual(boardBox!.x + boardBox!.width + 0.5);
  await hoverAndShoot(page, REACH_CELL, 'ghost-reach');

  // (3) 砦
  await page.getByTestId(FORT_CELL).hover();
  await expect(ghost).toHaveCount(0);
  await expect(hint).toHaveCount(0);
  await hoverAndShoot(page, FORT_CELL, 'ghost-fort');

  // (4) 魔力炉を選んで黒い経路外
  await cardButton(page, '弩砲').click();
  await cardButton(page, '魔力炉').click();
  await page.getByTestId(SLOT_CELL).hover();
  await expect(ghost).toHaveCount(1);
  await expect(hint).toHaveCount(0);
  await hoverAndShoot(page, SLOT_CELL, 'ghost-reactor');
});
