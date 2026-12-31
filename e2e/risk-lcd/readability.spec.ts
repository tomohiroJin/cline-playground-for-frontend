import { expect, test, type Locator, type Page } from '@playwright/test';

/** WCAG の明暗比。文字と背景の透けは、祖先までさかのぼって重ねてから比べる */
const readability = (locator: Locator) =>
  locator.evaluate((el) => {
    type Rgba = [number, number, number, number];
    const parse = (color: string): Rgba => {
      const [r, g, b, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
      return [r, g, b, a];
    };
    const over = (top: Rgba, bottom: Rgba): Rgba =>
      [0, 1, 2].map(i => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1) as Rgba;
    const layers: Rgba[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      const background = parse(getComputedStyle(e).backgroundColor);
      layers.push(background);
      if (background[3] === 1) break;
    }
    const background = layers.reduceRight<Rgba>((bottom, top) => over(top, bottom), [255, 255, 255, 1]);
    const luminance = (color: Rgba) => {
      const [r, g, b] = color.slice(0, 3).map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(el);
    const [light, dark] = [luminance(over(parse(style.color), background)), luminance(background)].sort((a, b) => b - a);
    return { size: parseFloat(style.fontSize), contrast: (light + 0.05) / (dark + 0.05) };
  });

const expectReadable = async (locator: Locator) => {
  for (const item of await locator.all()) {
    const { size, contrast } = await readability(item);
    const text = await item.textContent();
    expect(size, `「${text}」の文字の大きさ`).toBeGreaterThanOrEqual(10);
    expect(contrast, `「${text}」の明暗比`).toBeGreaterThanOrEqual(4.5);
  }
};

const expectNoOverlap = async (a: Locator, b: Locator) => {
  const [p, q] = [await a.boundingBox(), await b.boundingBox()];
  if (!p || !q) throw new Error('要素が見えていません');
  const apart = p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y;
  expect(apart, `${JSON.stringify(p)} と ${JSON.stringify(q)}`).toBe(true);
};

/** 時計を止め、障害が必ず左のレーンへ落ちるようにして始める */
const start = async (page: Page) => {
  await page.clock.install({ time: new Date('2026-12-01T12:00:00') });
  await page.addInitScript(() => {
    Math.random = () => 0;
    localStorage.setItem('game-notice-accepted:/risk-lcd', 'true');
    // 危険強調で列が濃くなっても読めることを確かめる
    localStorage.setItem('rlcd12', JSON.stringify({ plays: 3, sty: ['standard'], ui: ['ui_danger'], eq: ['standard'], tutorialDone: true, volume: 0 }));
  });
  await page.goto('/risk-lcd');
  await expect(page.getByText('GAME START')).toBeVisible();
  await page.clock.pauseAt(new Date('2026-12-01T12:05:00'));
  await page.getByText('GAME START').click();
};

for (const [name, viewport] of [['スマホ', { width: 390, height: 844 }], ['PC', { width: 1280, height: 900 }], ['背の低い PC', { width: 1366, height: 680 }]] as const) {
  test(`${name}: 賭けの材料が読め、得点が倍率に重ならず、倒れた理由が結果に出る`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await start(page);
    await expect(page.getByText(/^予告 L:\d段/)).toBeVisible();
    await expectReadable(page.getByText(/^予告 L:\d段/));

    // 予告が光っている途中の見出し
    await page.clock.runFor(1500 + 2300);
    await expect(page.getByText(/^予告\d$/)).toHaveCount(3);
    await expectReadable(page.getByText(/^予告\d$/));
    await expectReadable(page.getByText(/^×\d$/));

    // 最初の回避の得点
    await page.clock.runFor(300);
    const gain = page.getByText(/^\+\d+!?$/);
    await expect(gain).toBeVisible();
    for (const label of [...await page.getByText(/^×\d$/).all(), ...await page.getByText(/^予告\d$/).all()]) {
      await expectNoOverlap(gain, label);
    }

    // ST1 を抜けてパークを読む
    await expect(async () => {
      await page.clock.runFor(1000);
      await expect(page.getByText('PERK SELECT')).toBeVisible({ timeout: 100 });
    }).toPass({ intervals: [50] });
    await expectReadable(page.getByText(/^(⚠ RISK|✦ BUFF)$/));
    await expectReadable(page.getByText(/^(⚠ RISK|✦ BUFF)$/).locator('xpath=preceding-sibling::div'));
    await page.keyboard.press('Enter');

    // 左へ動いて倒れる
    await page.clock.runFor(2500);
    await page.keyboard.press('ArrowLeft');
    await expect(async () => {
      await page.clock.runFor(1000);
      await expect(page.getByText('GAME OVER')).toBeVisible({ timeout: 100 });
    }).toPass({ intervals: [50] });
    await expect(page.getByText(/^×\d+・予告\d段のレーンで被弾$/)).toBeVisible();
    await expect(page.getByTestId('defeat-lane').first()).toContainText('╳');
    await expect(page.getByTestId('next-unlock')).toBeVisible();
    await expect(page.getByText('PRESS ANY BUTTON')).toBeInViewport({ ratio: 1 });
  });
}
