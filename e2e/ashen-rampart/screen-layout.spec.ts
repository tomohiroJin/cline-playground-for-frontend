// e2e/ashen-rampart/screen-layout.spec.ts
/**
 * E2E: 1280×720 の全時点と補助の寸法（反復7 画面の寸法・設計書 §7.1）
 *
 * いまは計画 Task 7 Step 7 の計測だけを入れてある（Task 11 で表明を足していく）。
 * 計測は、名前を丸ごと -g に渡して1本ずつ走らせる（-g "計測" のように広く当てると、
 * 保全済みの JSON を後の値で上書きする）。
 *
 * 固定値（fixtures/*.json）は application/simulation/e2e-fixtures.manual.test.ts が書く。
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { advanceTicks, startExpedition, writeArtifact } from './layout-helpers';

interface SixCardHandFixture {
  deck: Record<string, number>;
  seed: string;
  ticksToSixCards: number;
}

const fixtureOf = (file: string): SixCardHandFixture =>
  JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8')) as SixCardHandFixture;

/** 札の1枚ぶんの計測 */
interface HandCardMeasure {
  name: string | null | undefined;
  slotWidth: number;
  scrollWidth: number | undefined;
  clientWidth: number | undefined;
  scrollHeight: number | undefined;
  clientHeight: number | undefined;
  contentHeight: number;
}

/** 1つの幅の手札（6枚の時点）の札を測る */
const measureCards = (page: Page): Promise<HandCardMeasure[]> =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="group"][aria-label="手札"] > *')).map((slot) => {
      const card = slot.querySelector('button');
      const parts = Array.from(card?.querySelectorAll('[data-hand-part]') ?? []);
      return {
        name: card?.getAttribute('aria-label'),
        slotWidth: slot.getBoundingClientRect().width,
        scrollWidth: card?.scrollWidth,
        clientWidth: card?.clientWidth,
        scrollHeight: card?.scrollHeight,
        clientHeight: card?.clientHeight,
        // 札は「絵｜文字の列（名前の行・数値の行）」の横並び。文字の列の高さと絵の高さの大きい方
        contentHeight: Math.max(
          parts.reduce((sum, part) => sum + part.getBoundingClientRect().height, 0),
          card?.querySelector('[data-testid^="card-art-"]')?.getBoundingClientRect().height ?? 0
        ),
      };
    })
  );

/**
 * 幅ごとに新しいコンテキストで遠征を始め、手札が6枚になった時点の札を測る
 *
 * startExpedition は page.clock.install と addInitScript を呼ぶので、同じ page で繰り返さない。
 */
const measureHand = async (
  browser: Browser,
  baseURL: string | undefined,
  widths: readonly number[],
  file: string
): Promise<unknown[]> => {
  const hand = fixtureOf(file);
  const rows: unknown[] = [];
  for (const width of widths) {
    const viewport = { width, height: width >= 1024 ? 720 : 900 };
    const context = await browser.newContext({ baseURL, viewport });
    try {
      const page = await context.newPage();
      await startExpedition(page, { deck: hand.deck, seed: hand.seed, installClock: true });
      await advanceTicks(page, hand.ticksToSixCards + 1);
      const cards = await measureCards(page);
      rows.push({ viewport, cardCount: cards.length, cards });
    } finally {
      await context.close();
    }
  }
  return rows;
};

const HAND_WIDTHS = [1720, 1600, 1440, 1280, 1262, 1100, 1024, 870, 800, 700, 600, 481, 400, 360] as const;
/** 1つの幅で遠征を始めて6枚まで進める時間の見込み（既定の 120 秒では14幅に足りない） */
const PER_WIDTH_TIMEOUT_MS = 60_000;

test('計測: 手札の札の中身（簡略化なし）', async ({ browser, baseURL }) => {
  test.setTimeout(HAND_WIDTHS.length * PER_WIDTH_TIMEOUT_MS);
  const rows = await measureHand(browser, baseURL, HAND_WIDTHS, 'six-card-hand.json');
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-hand-measure.json', rows);
  expect(rows).toHaveLength(HAND_WIDTHS.length);
});

test('計測: 手札の札の中身（簡略化あり）', async ({ browser, baseURL }) => {
  test.setTimeout(HAND_WIDTHS.length * PER_WIDTH_TIMEOUT_MS);
  // 簡略化した側で最も広い手札（業火・棘罠）で測る
  const rows = await measureHand(browser, baseURL, HAND_WIDTHS, 'six-card-hand-compact.json');
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-hand-measure-compact.json', rows);
  expect(rows).toHaveLength(HAND_WIDTHS.length);
});
