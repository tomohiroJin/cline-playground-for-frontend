// e2e/ashen-rampart/redesign-photos.spec.ts
/**
 * E2E: 盤面と札の見た目の作り直しの撮影（設計書 2026-12-04-ashen-rampart-visual-redesign §8・§9）
 *
 * 本人に見せる画像を作るだけ。ASHEN_LAYOUT_OUT が要る。撮り方とマウスの位置の印は ghost-photos.spec.ts と同じ。
 * 涸れ沢（シード 1 の層1・PLAINS_MAP）: (0,6) は射程外の草原、(1,2) は北の道。
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { DECK_20_GENERIC, escapeRegExp, screenshotPath, startExpedition, waitForCardInHand } from './layout-helpers';

test.skip(true, '段階3 でステージが変わった（撮り直さない）。シード 1 の涸れ沢は PLAINS_MAP ではなくなり、下のセルの前提が成り立たない。過去の撮影の記録として残す');
test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

const DRY_CREEK_SEED = '1';
const GRASS_CELL = 'cell-0-6';
const ROAD_CELL = 'cell-1-2';
const CURSOR_ID = 'e2e-cursor-mark';
const DECK = DECK_20_GENERIC;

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

/** 盤面・下の枠・知らせ・手札を含む範囲を撮る */
const shoot = async (page: Page, file: string): Promise<void> => {
  const target = screenshotPath(`2026-12-04-ashen-rampart-visual-redesign-${file}.png`);
  if (!target) return;
  const rects = (
    await Promise.all([
      pageRectOf(page.getByTestId('board-wrapper')),
      pageRectOf(page.getByTestId('board-info-slot')),
      pageRectOf(page.getByTestId('placement-reach-hint')),
      pageRectOf(page.getByRole('group', { name: '手札' })),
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

test('1280×720: 札なし・草原に乗せた弩砲・道に乗せた弩砲', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startExpedition(page, { deck: DECK, seed: DRY_CREEK_SEED, installClock: true });
  expect(await waitForCardInHand(page, '弩砲', 30)).toBe(true);
  const frame = page.getByTestId('placement-frame');

  await page.mouse.move(5, 5);
  await shoot(page, 'none');

  await cardButton(page, '弩砲').click();
  await expect(page.getByTestId(GRASS_CELL)).toHaveAttribute('data-path', 'false');
  await page.getByTestId(GRASS_CELL).hover();
  await expect(frame).toHaveCount(1);
  await hoverAndShoot(page, GRASS_CELL, 'grass');

  await expect(page.getByTestId(ROAD_CELL)).toHaveAttribute('data-path', 'true');
  await page.getByTestId(ROAD_CELL).hover();
  await expect(frame).toHaveCount(1);
  await hoverAndShoot(page, ROAD_CELL, 'road');
});

test('1280×720: 道にしか置けない罠（棘罠か落網）を選んだ盤面', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  // 罠だけのデッキにして、どちらかが開始の手札に入るようにする
  await startExpedition(page, { deck: { 棘罠: 3, 落網: 3, 石壁: 3, 魔力炉: 5, 弓兵: 3, 弩砲: 3 }, seed: DRY_CREEK_SEED, installClock: true });
  const hand = page.getByRole('group', { name: '手札' });
  const trap = hand.getByRole('button', { name: /(棘罠|落網) コスト/ }).first();
  await expect(trap).toBeVisible();
  await trap.click();
  await page.mouse.move(5, 5);
  // 草原（経路外）に網目が付き、道には付かない
  await expect(page.getByTestId(GRASS_CELL)).toHaveAttribute('data-blocked', 'true');
  await expect(page.getByTestId(ROAD_CELL)).toHaveAttribute('data-blocked', 'false');
  await shoot(page, 'trap');
});

test('360×740: 札なしの戦闘画面', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startExpedition(page, { deck: DECK, seed: DRY_CREEK_SEED, installClock: true });
  await page.mouse.move(1, 1);
  await shoot(page, '360');
});
