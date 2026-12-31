// e2e/ashen-rampart/prepare-and-rematch.spec.ts
/**
 * E2E: 始める前の時間・射程の下見・再戦と踏破の印（Issue #460）
 *
 * 1. 「開始」を押すまで時間・マナ・ドローが進まない
 * 2. 札を選んでマスに乗せる（タッチでは押す）と射程の輪が1つ出て、置いた後の能力表示の輪と同じ大きさになる
 * 3. 「同じ敵に組み直して挑む」で、敵の並びとデッキが前と同じになる
 * 4. 踏破の印が、開き直しても残る
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  advanceTicks,
  ashenRampartPath,
  beginStage,
  boxOf,
  handCardButton,
  NOTICE_STORAGE_KEY,
  startExpedition,
  WIDEST_HAND_SEED,
} from './layout-helpers';

/** 敗北までに足りる tick（screen-layout.spec.ts と同じ） */
const IDLE_DEFEAT_TICKS = 1_300;
/** 「開始」を押さずに待つ tick。秒読み（90）もドローも起きる長さ */
const WAIT_TICKS = 600;
/** このシードの層1（隘路）で、道のすぐ脇にある空きマス */
const CELL = 'cell-1-2';

const ringsOf = (page: Page): Locator => page.locator('[data-testid^="range-overlay-"]');
const widthOf = async (locator: Locator): Promise<number> => (await locator.boundingBox())?.width ?? Number.NaN;
const overflowX = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

/** 「開始」の手前まで進める。時計は止めておく */
const openPreparing = async (page: Page): Promise<void> => {
  await page.addInitScript((key) => localStorage.setItem(key, 'true'), NOTICE_STORAGE_KEY);
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(ashenRampartPath(WIDEST_HAND_SEED), { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.getByRole('button', { name: /速攻型 を読み込む/ }).click({ timeout: 30_000 });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  await page.getByRole('button', { name: 'この構成で始める' }).click();
  await expect(page.getByRole('button', { name: '開始', exact: true })).toBeVisible();
};

test('「開始」を押すまで時間もマナも手札も進まず、盤面と手札の位置は押しても動かない', async ({ page }) => {
  await openPreparing(page);
  const hand = page.getByTestId('hand-band');
  const before = await hand.innerText();
  const boardBefore = await boxOf(page, '[data-testid="board-wrapper"]');
  const firstCard = page.getByRole('group', { name: '手札' }).getByRole('button').first();
  const cardBefore = await firstCard.boundingBox();

  await advanceTicks(page, WAIT_TICKS);
  expect(await hand.innerText()).toBe(before);
  await expect(page.getByText('いまのうちに置けます')).toHaveCount(0);

  await beginStage(page);
  await expect(page.getByText('いまのうちに置けます')).toBeVisible();
  expect(await boxOf(page, '[data-testid="board-wrapper"]')).toEqual(boardBefore);
  expect(await firstCard.boundingBox()).toEqual(cardBefore);
  await advanceTicks(page, WAIT_TICKS / 10);
  expect(await hand.innerText()).not.toBe(before);
});

test('PC: 乗せたマスの射程の輪は1つだけで、置いた後の輪と同じ大きさ', async ({ page }) => {
  await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
  await handCardButton(page, '弩砲').click();
  await page.getByTestId(CELL).hover();
  await expect(ringsOf(page)).toHaveCount(1);
  const preview = await widthOf(ringsOf(page));
  const litCount = await page.getByTestId('covered-path-cell').count();
  expect(litCount).toBeGreaterThan(0);
  expect(await overflowX(page)).toBeLessThanOrEqual(0);

  await page.getByTestId(CELL).click();
  await advanceTicks(page, 1);
  await expect(ringsOf(page)).toHaveCount(0);
  await page.getByTestId(CELL).click();
  await expect(page.getByTestId('inspect-panel')).toBeVisible();
  await expect(ringsOf(page)).toHaveCount(1);
  expect(await widthOf(ringsOf(page))).toBeCloseTo(preview, 1);
  await expect(page.getByTestId('covered-path-cell')).toHaveCount(litCount);
});

test('スマホ: マスを押している間だけ射程の輪が出て、離すとそこに置かれる', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await context.newPage();
    await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
    await handCardButton(page, '弩砲').tap();
    const box = await page.getByTestId(CELL).boundingBox();
    if (!box) throw new Error('マスの位置が取れない');
    const touch = await context.newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    await expect(ringsOf(page)).toHaveCount(1);
    expect(await overflowX(page)).toBeLessThanOrEqual(0);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await advanceTicks(page, 1);
    await expect(ringsOf(page)).toHaveCount(0);
    await expect(page.getByTestId('unit-plate-1-2')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('再戦では敵の並びとデッキが前と同じで、そのまま始められる', async ({ page }) => {
  await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
  // この遠征の並びは画面に出ない記録から読む（記録は開始と同時に付く）
  const stageIdsOf = (): Promise<string[][]> =>
    page.evaluate(() => {
      const raw = localStorage.getItem('ashen-rampart:play-log-v10') ?? '{}';
      const events = (JSON.parse(raw) as { events?: Array<{ kind: string; stageIds?: string[] }> }).events ?? [];
      return events.filter((event) => event.kind === 'expedition_started').map((event) => event.stageIds ?? []);
    });
  await advanceTicks(page, IDLE_DEFEAT_TICKS);
  await page.getByRole('button', { name: '遠征の結果へ' }).click();
  await expect(page.getByText(/^通した敵: /)).toBeVisible();
  await page.getByRole('button', { name: '同じ敵に組み直して挑む' }).click();

  await expect(page.getByTestId('route-preview')).toContainText('前回と同じ敵');
  await page.getByRole('button', { name: 'この構成で始める' }).click();
  await beginStage(page);
  const [first, second] = await stageIdsOf();
  expect(first).toHaveLength(3);
  expect(second).toEqual(first);
});

test('踏破の印は、開き直しても構築画面に残る', async ({ page }) => {
  // 踏破まで遊ぶ検査は swift-playthrough.spec.ts が持つ。ここでは保存した値の読み込みと表示を見る
  await page.addInitScript(
    ([noticeKey]) => {
      localStorage.setItem(noticeKey!, 'true');
      localStorage.setItem(
        'ashen-rampart:route-records-v1',
        JSON.stringify({ 'narrows/raven-valley/ash-hill': 9, 'dry-creek/quarry/castle-town': 3 })
      );
    },
    [NOTICE_STORAGE_KEY]
  );
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(ashenRampartPath(WIDEST_HAND_SEED), { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const record = page.getByTestId('route-record');
  await expect(record).toHaveText('8通り中2つ踏破。この並びは最高で砦 9 / 12');
  // 最も長い文でも省略されない
  expect(await record.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
