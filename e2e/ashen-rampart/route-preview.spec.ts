// e2e/ashen-rampart/route-preview.spec.ts
/**
 * E2E: 構築画面の「この遠征で戦うステージ」の予告（反復8・設計書 §4）
 *
 * シードから決まる3ステージを、デッキを組む前に見せる。確かめること:
 * 1. 構築画面を開いた時点で、見出しと3枚のカードがビューポートの中にある（1280×720・360×740。
 *    見出しの直後・プリセットのボタンの前に置くので、スクロールせずに見える。足元の帯の外）
 * 2. シード欄を書き換えると3枚が変わる（案内文でも高さは同じ）
 * 3. 始めた遠征の最初のステージ名が、予告の層1 の名前と一致する。上の帯は 360px 幅でも
 *    広い画面と同じ高さを保つ（折り返さない）。カードの文字は「層N 名前 型」の順
 * 4. 遠征に敗れて「デッキを組み直す」を押すと構築画面に戻り（直接遠征に入らない）、
 *    予告が出て、シード欄は新しいシードで埋まっている
 */
import { test, expect, type Page } from '@playwright/test';
import { advanceTicks, expectFullyVisible, NOTICE_STORAGE_KEY, SEED_LABEL, startExpedition } from './layout-helpers';

const HEADING = 'この遠征で戦うステージ（シードで変わる）';
/** 敗北まで無配置で進める tick（screen-layout.spec.ts と同じ。測り直しはコントローラが E2E で確かめる） */
const IDLE_DEFEAT_TICKS = 1_300;

const VIEWPORTS = [
  { name: '1280x720', width: 1280, height: 720 },
  { name: '360x740', width: 360, height: 740 },
] as const;

/** 構築画面を開く（速攻型は読み込まない。シード欄はマウント時に新しいシードが入る） */
const openBuilder = async (page: Page): Promise<void> => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, 'true');
    localStorage.removeItem('ashen-rampart:play-log-v10');
    localStorage.removeItem('ashen-rampart:briefing-seen-v2');
  }, NOTICE_STORAGE_KEY);
  await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.getByTestId('route-preview')).toBeVisible({ timeout: 30_000 });
};

/** 予告の3枚のカードの文字列（「層N 名前 型」） */
const rowsOf = async (page: Page): Promise<string[]> => page.getByTestId('route-preview-row').allTextContents();

/** 要素の箱がビューポートの中にある（top + height <= innerHeight。左右も溢れない） */
const expectInViewport = async (page: Page, testId: string): Promise<void> => {
  const box = await page.getByTestId(testId).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, vh: innerHeight };
  });
  expect(box.top, `${testId} の上端`).toBeGreaterThanOrEqual(0);
  expect(box.bottom, `${testId} の下端`).toBeLessThanOrEqual(box.vh);
  expect(box.left, `${testId} の左端`).toBeGreaterThanOrEqual(0);
  expect(box.right, `${testId} の右端`).toBeLessThanOrEqual(box.vw);
};

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('開いた時点で、見出しと3枚がビューポートの中にあり、足元の帯の外でプリセットのボタンより上にある', async ({ page }) => {
      await openBuilder(page);
      const preview = page.getByTestId('route-preview');
      await expect(preview).toContainText(HEADING);
      await expect(page.getByTestId('route-preview-row')).toHaveCount(3);
      await expectInViewport(page, 'route-preview');
      // 足元の帯の外にあり、プリセットのボタンより上にある
      await expect(page.getByTestId('deck-footer').getByTestId('route-preview')).toHaveCount(0);
      const previewBox = await preview.boundingBox();
      const presetBox = await page.getByRole('button', { name: /速攻型 を読み込む/ }).boundingBox();
      expect(previewBox && presetBox && previewBox.y + previewBox.height <= presetBox.y).toBe(true);
      // 3枚それぞれも中にある（予約した高さの中で切れていない）
      for (const row of await page.getByTestId('route-preview-row').all()) {
        await expectFullyVisible(page, row);
      }
    });

    test('シード欄を書き換えると3枚が変わる', async ({ page }) => {
      await openBuilder(page);
      const seedField = page.getByLabel(SEED_LABEL);
      // 欄は最初から数字で埋まっている（空欄ではない）
      await expect(seedField).toHaveValue(/^\d+$/);
      // 5つのシードで予告を読み、3枚が変わること（全部が同じ並びにならないこと）を確かめる
      const seen = new Set<string>();
      for (const seed of ['1', '2', '3', '4', '5']) {
        await seedField.fill(seed);
        const rows = await rowsOf(page);
        expect(rows).toHaveLength(3);
        seen.add(rows.join('|'));
      }
      expect(seen.size).toBeGreaterThan(1);
      // 数字でない入力では案内文になり、高さは変わらない
      const before = await page.getByTestId('route-preview').boundingBox();
      await seedField.fill('abc');
      await expect(page.getByTestId('route-preview-row')).toHaveCount(0);
      const after = await page.getByTestId('route-preview').boundingBox();
      expect(after?.height).toBe(before?.height);
      // シードが読めないときは、予告を見ずに始められないよう開始ボタンが押せない
      await expect(page.getByRole('button', { name: 'この構成で始める' })).toBeDisabled();
    });

    test('始めた遠征の最初のステージ名が予告の層1 と一致し、上の帯が折り返さない', async ({ page }) => {
      await openBuilder(page);
      await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
      await page.getByLabel(SEED_LABEL).fill('1');
      const tier1 = (await rowsOf(page))[0] ?? '';
      const match = /^層1 (.+) (?:序盤から速い|後半に重い)$/.exec(tier1);
      expect(match, `予告の層1 の行: ${tier1}`).not.toBeNull();
      const stageName = match![1]!;
      await page.getByRole('button', { name: 'この構成で始める' }).click();
      await page.getByRole('button', { name: '開始' }).click();
      const bar = page.getByRole('status', { name: '遠征の進み具合' });
      await expect(bar).toContainText('層 1 / 3');
      await expect(bar).toContainText(stageName);
      // 上の帯は1行（上下の余白 4px×2 ＋ 罫線 1px ＋ 1行）。折り返すと 28px を超える
      const height = (await bar.boundingBox())?.height ?? Number.NaN;
      expect(height).toBeLessThanOrEqual(28);
    });
  });
}

test('敗北後の「デッキを組み直す」は構築画面に戻り、予告と新しいシードが出る', async ({ page }) => {
  await startExpedition(page, { installClock: true });
  await advanceTicks(page, IDLE_DEFEAT_TICKS);
  await page.getByRole('button', { name: '遠征の結果へ' }).click();
  await page.getByLabel(/遠征の振り返りを記録する/).fill('E2E');
  await page.getByRole('button', { name: '記録する' }).click();
  await page.getByRole('button', { name: 'デッキを組み直す' }).click();
  // 直接遠征に入らず、構築画面に戻る
  await expect(page.getByRole('heading', { name: 'デッキを組む' })).toBeVisible();
  await expect(page.getByRole('status', { name: '遠征の進み具合' })).toHaveCount(0);
  await expect(page.getByTestId('route-preview')).toContainText(HEADING);
  await expect(page.getByTestId('route-preview-row')).toHaveCount(3);
  await expect(page.getByLabel(SEED_LABEL)).toHaveValue(/^\d+$/);
});
