// e2e/ashen-rampart/layout-before.spec.ts
/**
 * E2E: 変更前の画面の計測と撮影（画面の寸法の設計書 §1・§7.4）
 *
 * **変更前のビルド（05dca9f4 の main）でだけ走らせる。** 変更後は測る要素が無くなるので
 * ASHEN_LAYOUT_BEFORE=1 のときだけ動く。出力は ASHEN_LAYOUT_OUT のディレクトリへ書く。
 */
import { test, expect, type Page } from '@playwright/test';
import { advanceTicks, boxOf, escapeRegExp, screenshotPath, startExpedition, waitForCardInHand, WIDEST_HAND_SEED, writeArtifact } from './layout-helpers';

test.skip(!process.env.ASHEN_LAYOUT_BEFORE, '変更前のビルドでだけ走らせる');

const SELECTORS = {
  expeditionBar: '[role="status"][aria-label="遠征の進み具合"]',
  statusBar: '[data-testid="run-status-bar"]',
  board: '[data-testid="board-wrapper"]',
  boardInfo: '[data-testid="board-info-slot"]',
  legend: '[aria-label="敵の凡例"]',
  handCards: '[role="group"][aria-label="手札"]',
} as const;

const measureAll = async (page: Page) => {
  const entries = await Promise.all(
    Object.entries(SELECTORS).map(async ([key, selector]) => [key, await boxOf(page, selector)] as const)
  );
  const handBand = await page.evaluate(() => {
    const cards = document.querySelector('[role="group"][aria-label="手札"]');
    const band = cards?.parentElement;
    const r = band?.getBoundingClientRect();
    return r ? { top: r.top, height: r.height } : null;
  });
  const documentHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  return { ...Object.fromEntries(entries), handBand, documentHeight };
};

test('変更前の戦闘画面を 1280×720・1024×720・1280×800 で測る', async ({ page }) => {
  const results: Record<string, unknown> = {};
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1024, height: 720 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    results[`${viewport.width}x${viewport.height}`] = await measureAll(page);
  }
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-before.json', {
    build: 'before（05dca9f4）',
    measuredAt: new Date().toISOString(),
    results,
  });
  expect(Object.keys(results)).toHaveLength(3);
});

test('変更前の盤面を札3種と魔力炉の配置待ちで撮る', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startExpedition(page, {
    deck: { 弩砲: 3, 魔力炉: 3, 棘罠: 3, 石壁: 3 },
    // シード7: 1〜8 を試した中で、弩砲・魔力炉・棘罠・魔力炉の配置待ちの4枚がそろって撮れた最初のシード（1〜6 は reactor-waiting か trap が撮れない）
    seed: '7',
    installClock: true,
  });
  let shots = 0;
  const shoot = async (name: string): Promise<void> => {
    const file = screenshotPath(name);
    if (!file) return;
    await page.getByTestId('board-wrapper').screenshot({ path: file });
    shots += 1;
  };
  const hand = page.getByRole('group', { name: '手札' });
  // 開始手札は3枚（INITIAL_HAND_SIZE）なので、目的の札が来るまで時計を進める
  const select = async (cardName: string): Promise<boolean> => {
    if (!(await waitForCardInHand(page, cardName, 60))) return false;
    await hand.getByRole('button', { name: new RegExp(`${escapeRegExp(cardName)} コスト`) }).first().click();
    return true;
  };
  for (const [cardName, file] of [
    ['弩砲', 'guard'],
    ['魔力炉', 'reactor'],
    ['棘罠', 'trap'],
  ] as const) {
    if (await select(cardName)) {
      await shoot(`2026-09-29-ashen-rampart-iteration7-screen-layout-before-board-${file}.png`);
      await select(cardName); // 選択を外す
    }
  }
  // 魔力炉を1つ置いた直後にもう1枚の魔力炉を選ぶと、配置待ちの間の表示になる。
  // 2枚目は引くまで待つと配置待ちが明けうるので、手札に2枚そろってから置く
  const reactors = hand.getByRole('button', { name: /魔力炉 コスト/ });
  for (let second = 0; second < 90 && (await reactors.count()) < 2; second += 1) await advanceTicks(page, 10);
  if ((await reactors.count()) >= 2) {
    await reactors.first().click();
    await page.locator('[aria-label*="ここに置ける"]').first().click();
    await advanceTicks(page, 1);
    if (await select('魔力炉')) {
      await shoot('2026-09-29-ashen-rampart-iteration7-screen-layout-before-board-reactor-waiting.png');
    }
  }
  // 保全が目的なので、出力先があるときは4枚そろったことを表明する
  if (process.env.ASHEN_LAYOUT_OUT) expect(shots).toBe(4);
});
