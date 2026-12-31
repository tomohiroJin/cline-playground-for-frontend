/**
 * 迷宮の残響 E2E テスト: 選択肢が、ほかの表示に隠れない
 *
 * 1周目だけ出る「心得」が、手がかりの文で縦に伸びた選択肢に重なって押せなくなる不具合の再発を防ぐ。
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { LEPage } from './helpers/le-page';

/** 1周目のまま、最初の場面から手がかりの文が出る（情報35以上で始まる）保存データ */
const FIRST_RUN_WITH_HINTS = {
  runs: 0, escapes: 0, kp: 0, bestFloor: 0, totalEvents: 0, totalDeaths: 0,
  unlocked: ['u1', 'u11', 'u27', 'u29', 'u31', 'u33', 'u34', 'u35', 'u36', 'u38', 'u40'],
  endings: [], clearedDifficulties: [], lastRun: null, activeTitle: null,
};

const choicesOf = (page: Page): Locator => page.locator('button:has(.cn)');

/** 要素の中央で、いちばん手前にあるのがその要素か */
const isFrontmostAtCenter = (target: Locator): Promise<boolean> =>
  target.evaluate(el => {
    const box = el.getBoundingClientRect();
    const front = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return front !== null && el.contains(front);
  });

/** 要素の中央を、マウスで押す（隠れていれば、手前のものが押される） */
const pressCenter = async (page: Page, target: Locator): Promise<void> => {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

/** 文章が出終わり、押せるものが並び終わるまで待つ */
const waitForText = async (page: Page): Promise<void> => {
  await page.waitForTimeout(150); // 前の場面の文章の長さが残る、切り替えの一瞬を避ける
  await expect(page.getByText('▌')).toBeHidden();
  await page.waitForTimeout(800); // 選択肢が滑り込む動きの終わりを待つ
};

/** 階層の入口なら道を選び、選択肢が出そろうまで待つ */
const reachChoices = async (page: Page): Promise<void> => {
  const entrance = page.getByText(/道を選ぶ ──/);
  const situation = page.getByText('▌').or(page.getByText('── 行動を選択 ──'));
  await expect(entrance.or(situation).first()).toBeVisible();
  if (await entrance.isVisible()) await choicesOf(page).first().click();
  await waitForText(page);
  await expect(page.getByText('── 行動を選択 ──')).toBeVisible();
};

for (const viewport of [{ width: 1280, height: 900 }, { width: 1366, height: 680 }, { width: 390, height: 844 }]) {
  test(`${viewport.width}×${viewport.height}: 1周目に、3番の選択肢の中央を押して選べる`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const game = new LEPage(page);
    await page.addInitScript(data => localStorage.setItem('labyrinth-echo-save', JSON.stringify(data)), FIRST_RUN_WITH_HINTS);
    await game.goto();
    await game.startGame();
    await game.selectDifficulty('探索者');

    for (let scene = 1; scene <= 3; scene++) {
      await reachChoices(page);
      const choices = choicesOf(page);
      for (let i = 0; i < await choices.count(); i++) {
        await choices.nth(i).scrollIntoViewIfNeeded();
        expect.soft(await isFrontmostAtCenter(choices.nth(i)), `${scene}場面目の${i + 1}番が隠れている`).toBe(true);
      }
      await pressCenter(page, choices.last());
      await expect(page.getByText('結 果')).toBeVisible();
      await waitForText(page);
      await pressCenter(page, page.getByRole('button', { name: '先に進む' }));
    }
  });
}
