// e2e/ashen-rampart/stripe-legend.spec.ts
/**
 * E2E: 赤い斜線の説明の行が収まる（画面の寸法の設計書 §3.5.1・計画 Task 4b Step 7）
 *
 * 弩砲を選んだ時点で、説明の行（内側の stripe-legend）の文が切れていないことを直接測る。
 * expectFullyVisible の省略記号の免除には頼らない（説明の行は text-overflow を持たないことも表明する）。
 * 長い文と短い文の切り替えはコンテナクエリで、jsdom では測れないのでここで測る。
 */
import { test, expect, type Page } from '@playwright/test';
import { startExpedition, waitForCardInHand } from './layout-helpers';

/** BoardInfoSlot.tsx の STRIPE_LEGEND_LONG_MIN_PX の写し（e2e から製品のコードは import しない） */
const STRIPE_LEGEND_LONG_MIN_PX = 370;
/** 層1 が涸れ沢（射程持ちがいて斜線が出る）になるシード。mesh-photos.spec.ts と同じ */
const DRY_CREEK_SEED = '1';

interface LegendMeasure {
  boxWidth: number;
  lineScroll: number;
  lineClient: number;
  textOverflow: string;
  longDisplay: string;
  shortDisplay: string;
  /** 長い文を一時的に出したときの行の scrollWidth と clientWidth（短い文の寸法でだけ意味がある） */
  forcedLongScroll: number;
  forcedLongClient: number;
}

const measureLegend = (page: Page): Promise<LegendMeasure> =>
  page.evaluate(() => {
    const box = document.querySelector<HTMLElement>('[data-testid="stripe-legend-box"]');
    const line = document.querySelector<HTMLElement>('[data-testid="stripe-legend"]');
    const long = line?.querySelector<HTMLElement>('[data-variant="long"]');
    const short = line?.querySelector<HTMLElement>('[data-variant="short"]');
    if (!box || !line || !long || !short) throw new Error('説明の行が無い');
    const measured = {
      boxWidth: box.getBoundingClientRect().width,
      lineScroll: line.scrollWidth,
      lineClient: line.clientWidth,
      textOverflow: getComputedStyle(line).textOverflow,
      longDisplay: getComputedStyle(long).display,
      shortDisplay: getComputedStyle(short).display,
    };
    // 閾値が大きすぎても緑になるのを防ぐため、長い文だけを出したときのはみ出しも測る
    const savedLong = long.style.display;
    const savedShort = short.style.display;
    long.style.display = 'inline';
    short.style.display = 'none';
    const forcedLongScroll = line.scrollWidth;
    const forcedLongClient = line.clientWidth;
    long.style.display = savedLong;
    short.style.display = savedShort;
    return { ...measured, forcedLongScroll, forcedLongClient };
  });

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1024, height: 720 },
  { width: 360, height: 740 },
];

for (const viewport of VIEWPORTS) {
  test(`${viewport.width}×${viewport.height}: 弩砲を選ぶと説明の行が切れずに出る`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startExpedition(page, { deck: { 弩砲: 3, 魔力炉: 3, 棘罠: 3, 石壁: 3 }, seed: DRY_CREEK_SEED, installClock: true });
    expect(await waitForCardInHand(page, '弩砲', 30)).toBe(true);
    await page.getByRole('group', { name: '手札' }).getByRole('button', { name: /弩砲 コスト/ }).first().click();

    const legend = page.getByTestId('stripe-legend');
    await expect(legend).toBeVisible();
    const m = await measureLegend(page);
    test.info().annotations.push({ type: 'measure', description: JSON.stringify(m) });

    expect(m.textOverflow).not.toBe('ellipsis');
    expect(m.lineScroll).toBeLessThanOrEqual(m.lineClient);
    // 長い文と短い文のどちらか片方だけが出ている
    expect([m.longDisplay === 'none', m.shortDisplay === 'none'].filter(Boolean)).toHaveLength(1);
    if (m.longDisplay !== 'none') {
      expect(m.boxWidth).toBeGreaterThanOrEqual(STRIPE_LEGEND_LONG_MIN_PX);
    } else {
      expect(m.boxWidth).toBeLessThan(STRIPE_LEGEND_LONG_MIN_PX);
      // 短い文の寸法では、長い文は本当に収まらない（閾値が大きすぎない）
      expect(m.forcedLongScroll).toBeGreaterThan(m.forcedLongClient);
    }
  });
}

test('閾値は長い文の実際の幅以上（閾値ちょうどの幅で長い文がはみ出さない）', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startExpedition(page, { deck: { 弩砲: 3, 魔力炉: 3, 棘罠: 3, 石壁: 3 }, seed: DRY_CREEK_SEED, installClock: true });
  expect(await waitForCardInHand(page, '弩砲', 30)).toBe(true);
  await page.getByRole('group', { name: '手札' }).getByRole('button', { name: /弩砲 コスト/ }).first().click();
  await expect(page.getByTestId('stripe-legend')).toBeVisible();
  // 行の中身（見本＋隙間＋長い文）＋左右の余白 = 長い文が要る行の幅
  const needed = await page.evaluate(() => {
    const line = document.querySelector<HTMLElement>('[data-testid="stripe-legend"]')!;
    const swatch = line.querySelector<HTMLElement>('[data-testid="stripe-swatch"]')!;
    const long = line.querySelector<HTMLElement>('[data-variant="long"]')!;
    const style = getComputedStyle(line);
    return (
      swatch.getBoundingClientRect().width +
      parseFloat(style.columnGap || style.gap || '0') +
      long.getBoundingClientRect().width +
      parseFloat(style.paddingLeft) +
      parseFloat(style.paddingRight)
    );
  });
  test.info().annotations.push({ type: 'needed', description: String(needed) });
  expect(needed).toBeLessThanOrEqual(STRIPE_LEGEND_LONG_MIN_PX);
});
