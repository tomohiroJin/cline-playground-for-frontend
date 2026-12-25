/**
 * E2E: スマートフォンの画面で、操作ボタン・HUD・ミニマップが重ならないことの確認
 *
 * ミニマップが ◀ を覆い、タッチで左を向けなかった不具合の再発を防ぐ。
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
  await page.getByText(difficulty).waitFor();
  // 画面が低いとタイトルのボタンが画面の外に出るため、位置によらず押す
  await page.getByText(difficulty).dispatchEvent('click');
  await page.getByText('スキップ').dispatchEvent('click');
  await expect(page.getByTestId('minimap')).toBeVisible();
};

/** 部品どうしの重なり・画面からのはみ出し・覆われて押せないボタンを列挙する */
const findLayoutProblems = (page: Page) =>
  page.evaluate(() => {
    const find = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const hudGroups = [...find('hud').children];

    // 「敵が近い！」は敵が寄ったときだけ出るので、同じ大きさの枠を足して最も混む状態にする
    const warning = hudGroups[1].lastElementChild!.cloneNode(true) as HTMLElement;
    warning.style.minWidth = '120px';
    hudGroups[1].append(warning);

    const buttons = [...find('controls').querySelectorAll('button')];
    const parts = [
      ...hudGroups.flatMap(group => [...group.children]),
      find('minimap'),
      ...buttons,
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
  // 初級はハートの数が最多、上級はミニマップが最大
  for (const difficulty of ['初級', '上級']) {
    test(`${name}・${difficulty}で、操作ボタン・HUD・ミニマップが重ならない`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await startGame(page, difficulty);
      expect(await findLayoutProblems(page)).toEqual([]);
    });
  }
}
