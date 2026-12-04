// e2e/ashen-rampart/hand-height.spec.ts
/**
 * E2E: 手札の札の高さと段数（見た目の作り直しの計画 Task 7・設計書 §6）
 *
 * 札の絵を名前の左に 36px（360px 幅では 28px）で置いた後も、札の高さが 50px
 * （layout-constants.ts の HAND_CARD_ROW_PX）を超えず、手札の段が増えないことを測る。
 */
import { test, expect } from '@playwright/test';
import { startExpedition, WIDEST_HAND_SEED } from './layout-helpers';

/** layout-constants.ts の HAND_CARD_ROW_PX の写し（e2e から製品のコードは import しない） */
const HAND_CARD_ROW_PX = 50;

/**
 * maxRows: 360×740 は作り直しの前（cb04bea0）から3枚で2段だった（札の上端 936・993）。
 * 狭い画面の手札の並びは画面の寸法の計画の Task 7 が扱うので、ここでは「2段より増えない」を守る
 */
const VIEWPORTS = [
  { width: 1280, height: 720, maxRows: 1 },
  { width: 1024, height: 720, maxRows: 1 },
  { width: 360, height: 740, maxRows: 2 },
];

for (const { maxRows, ...viewport } of VIEWPORTS) {
  test(`${viewport.width}×${viewport.height}: 手札の札は高さ ${HAND_CARD_ROW_PX}px 以下で ${maxRows} 段まで`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
    const cards = page.getByRole('group', { name: '手札' }).getByRole('button', { name: /コスト/ });
    await expect(cards.first()).toBeVisible();
    const boxes = await cards.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), height: r.height };
      })
    );
    test.info().annotations.push({ type: 'boxes', description: JSON.stringify(boxes) });
    expect(boxes.length).toBeGreaterThan(0);
    boxes.forEach((b) => expect(b.height).toBeLessThanOrEqual(HAND_CARD_ROW_PX));
    expect(new Set(boxes.map((b) => b.top)).size).toBeLessThanOrEqual(maxRows);
  });
}
