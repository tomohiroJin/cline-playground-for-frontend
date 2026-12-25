/**
 * E2E: スマートフォンの画面で、どの画面のボタンも見えて押せ、部品が重ならないことの確認
 *
 * ミニマップが ◀ を覆い、タッチで左を向けなかった不具合と、
 * 横持ちのタイトルで見出しと「上級」が画面の外に出ていた不具合の再発を防ぐ。
 */
import { test, expect, type Page } from '@playwright/test';

// 共通設定は GPU もソフトウェア描画も切っているが、このゲームは WebGL が無いとプレイ画面を出せない
test.use({
  hasTouch: true,
  launchOptions: { args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] },
});

const SCREENS = [
  { name: '縦 375×667', width: 375, height: 667 },
  { name: '縦 320×568', width: 320, height: 568 },
  { name: '横 667×375', width: 667, height: 375 },
  { name: '横 568×320', width: 568, height: 320 },
  { name: '横 844×390', width: 844, height: 390 },
];

const startGame = async (page: Page, difficulty: string) => {
  await page.goto('/maze-horror?e2e=1');
  await page.getByText(difficulty).click();
  await page.getByText('スキップ').click();
  await expect(page.getByTestId('minimap')).toBeVisible();
};

/** 画面の外に出ている見出し・ボタンと、中央を押しても反応しないボタンを列挙する */
const findHiddenParts = (page: Page) =>
  page.evaluate(() => {
    const problems: string[] = [];
    document.querySelectorAll('main h1, main p, main button').forEach(el => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      const name = el.textContent?.trim();
      if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) problems.push(`画面の外: ${name}`);
      if (el.tagName !== 'BUTTON') return;
      const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
      if (!el.contains(hit)) problems.push(`押せない: ${name}`);
    });
    return problems;
  });

/** 部品どうしの重なり・画面からのはみ出し・覆われて押せないボタンを列挙する */
const findLayoutProblems = (page: Page) =>
  page.evaluate(() => {
    const find = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const hudGroups = [...find('hud').children];

    // 「敵が近い！」は敵が寄ったときだけ出るので、同じ大きさの枠を足して最も混む状態にする
    const warning = hudGroups[1].lastElementChild!.cloneNode(true) as HTMLElement;
    warning.style.minWidth = '120px';
    hudGroups[1].append(warning);

    const pause = find('hud').querySelector('button')!;
    const moveAndAction = [...find('controls').querySelectorAll('button')];
    const buttons = [pause, ...moveAndAction];
    const parts = [
      ...hudGroups.flatMap(group => [...group.children]),
      find('minimap'),
      ...moveAndAction,
      document.querySelector('[aria-label="ホームに戻る"]')!,
    ].map(el => ({ name: el.textContent?.trim() || 'ミニマップ', rect: el.getBoundingClientRect() }));

    const problems: string[] = [];
    parts.forEach((a, i) => {
      const { left, right, top, bottom } = a.rect;
      if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) problems.push(`画面の外: ${a.name}`);
      parts.slice(i + 1).forEach(b => {
        if (left < b.rect.right && b.rect.left < right && top < b.rect.bottom && b.rect.top < bottom) {
          problems.push(`重なり: ${a.name} と ${b.name}`);
        }
      });
    });
    buttons.forEach(button => {
      const r = button.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!button.contains(hit)) problems.push(`押せない: ${button.textContent}`);
    });
    warning.remove();
    return problems;
  });

for (const { name, width, height } of SCREENS) {
  test(`${name}で、タイトルと物語の見出しとボタンが画面に収まる`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/maze-horror?e2e=1');
    await page.getByText('上級').waitFor();
    expect(await findHiddenParts(page)).toEqual([]);

    await page.getByText('上級').click();
    // 物語の文が出そろうと「ゲーム開始」が増え、画面が最も混む
    await page.getByText('ゲーム開始').waitFor({ timeout: 20_000 });
    expect(await findHiddenParts(page)).toEqual([]);
  });

  test(`${name}で、遊び方の「閉じる」が画面に収まり、一覧を最後まで送れる`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/maze-horror?e2e=1');
    await page.getByRole('button', { name: /遊び方/ }).tap();
    await expect(page.getByRole('button', { name: '閉じる' })).toBeInViewport({ ratio: 1 });
    await page.getByText('スタミナ消費').scrollIntoViewIfNeeded();
    await expect(page.getByText('スタミナ消費')).toBeInViewport();
  });

  // 初級はハートの数が最多、上級はミニマップが最大
  for (const difficulty of ['初級', '上級']) {
    test(`${name}・${difficulty}で、操作ボタン・HUD・ミニマップが重ならない`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await startGame(page, difficulty);
      expect(await findLayoutProblems(page)).toEqual([]);
    });
  }
}
