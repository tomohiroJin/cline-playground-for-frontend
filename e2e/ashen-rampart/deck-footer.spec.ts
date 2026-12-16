// e2e/ashen-rampart/deck-footer.spec.ts
/**
 * E2E: デッキを組む画面の足元の帯が札を覆って「下が欠けて見える」のを直した（帯を区切って見せる）
 *
 * 帯（position: sticky; bottom: 0）が札の一覧の下の段を覆い、1366×657 では2段目の −/＋ から
 * 帯の下に隠れていた。帯は下に貼り付いたまま区切り、一覧の下にまだ見えていない札があるあいだは
 * 帯のすぐ上に「下にまだ札があります ▼」を出す（判定は deck-footer.ts の isContentHiddenBelow）。
 * jsdom ではレイアウトを測れないので、表示の出し入れはここで確かめる。
 *
 * ASHEN_LAYOUT_OUT があれば、修正後の画面を撮る（本人に見せる画像）。
 */
import { test, expect, type Page } from '@playwright/test';
import { expectClickable, expectFullyVisible, NOTICE_STORAGE_KEY, screenshotPath } from './layout-helpers';

const START_LABEL = 'この構成で始める';

/** デッキを組む画面を開き、速攻型を読み込む（開始までは進めない） */
const openDeckWithRushPreset = async (page: Page): Promise<void> => {
  await page.addInitScript((key) => localStorage.setItem(key, 'true'), NOTICE_STORAGE_KEY);
  await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const preset = page.getByRole('button', { name: /速攻型 を読み込む/ });
  await expect(preset).toBeVisible({ timeout: 30_000 });
  await preset.click();
};

/** 札の一覧の最後の札（構築で選べる16種の最後） */
const lastCardOf = (page: Page) => page.getByTestId('deck-card-list').getByRole('group').last();

/** 画面の入りの演出（暗転からのフェード）の途中を撮らないよう、アニメーションを終わらせて撮る */
const shoot = async (page: Page, name: string): Promise<void> => {
  const target = screenshotPath(name);
  if (target) await page.screenshot({ path: target, animations: 'disabled' });
};

test.describe('1366×657（帯が札の一覧の下の段を覆う高さ）', () => {
  test.use({ viewport: { width: 1366, height: 657 } });

  test('開いた時点で手がかりが見え、一番下までスクロールすると消え、最後の札の −/＋ が帯に覆われずに押せる', async ({
    page,
  }) => {
    await openDeckWithRushPreset(page);
    const cue = page.getByTestId('deck-more-below');
    const footer = page.getByTestId('deck-footer');

    // 帯は下に貼り付いたまま、手がかりは帯のすぐ上に見える
    await expect(footer).toHaveCSS('position', 'sticky');
    await expect(cue).toBeVisible();
    await expect(cue).toHaveText('下にまだ札があります ▼');
    const cueBox = await cue.boundingBox();
    const footerBox = await footer.boundingBox();
    expect(cueBox && footerBox && cueBox.y + cueBox.height <= footerBox.y).toBe(true);
    await expectFullyVisible(page, page.getByRole('button', { name: START_LABEL }));
    await shoot(page, 'deck-footer-1366x657-top.png');

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(cue).toBeHidden();

    // 最後の札の −/＋ は帯に覆われていない（中心の点が他の要素に覆われていない・画面の中）
    const last = lastCardOf(page);
    const add = last.getByRole('button', { name: /を1枚増やす/ });
    const remove = last.getByRole('button', { name: /を1枚減らす/ });
    await expectFullyVisible(page, add);
    await expectFullyVisible(page, remove);
    const lastBox = await last.boundingBox();
    const footerAfter = await footer.boundingBox();
    expect(lastBox && footerAfter && lastBox.y + lastBox.height <= footerAfter.y).toBe(true);
    // 押せる（＋で1枚足すと 21 枚（速攻型は20枚）になり、− で戻せる）
    await expectClickable(add);
    await add.click();
    await expectClickable(remove);
    await remove.click();
    await expectFullyVisible(page, page.getByRole('button', { name: START_LABEL }));
    await shoot(page, 'deck-footer-1366x657-bottom.png');
  });
});

test.describe('1536×864（撮影のみ・手がかりの出し入れも確かめる）', () => {
  test.use({ viewport: { width: 1536, height: 864 } });

  test('開いた時点と一番下までスクロールした後', async ({ page }) => {
    await openDeckWithRushPreset(page);
    await shoot(page, 'deck-footer-1536x864-top.png');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.getByTestId('deck-more-below')).toBeHidden();
    await expectFullyVisible(page, lastCardOf(page).getByRole('button', { name: /を1枚増やす/ }));
    await shoot(page, 'deck-footer-1536x864-bottom.png');
  });
});

test.describe('1920×1080（札の一覧が全部収まる）', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('手がかりが出ない', async ({ page }) => {
    await openDeckWithRushPreset(page);
    await expect(page.getByTestId('deck-more-below')).toBeHidden();
    await expectFullyVisible(page, lastCardOf(page).getByRole('button', { name: /を1枚増やす/ }));
    await shoot(page, 'deck-footer-1920x1080.png');
  });
});
